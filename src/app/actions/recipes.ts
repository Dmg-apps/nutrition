"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireNutritionist } from "@/lib/auth";
import { FOOD_CATEGORY_OPTIONS, FOOD_COMPOSITION_COLUMNS, FOOD_ORIGIN_OPTIONS, MEAL_TYPE_OPTIONS } from "@/lib/recipes/constants";
import { ALLERGEN_OPTIONS } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalNumber, optionalText, type ActionState } from "@/lib/validation";

const uuid = z.uuid();
const values = <T extends readonly { value: string }[]>(opts: T) =>
  opts.map((o) => o.value) as unknown as [T[number]["value"], ...T[number]["value"][]];

export interface FoodHit {
  id: string;
  name: string;
  category: string;
  origin: "vegetal" | "lacteo" | "huevo" | "pescado" | "marisco" | "carne" | "miel";
  source: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  sugars_g: number | null;
  fat_g: number;
  sat_fat_g: number | null;
  fiber_g: number;
  salt_g: number | null;
  allergens: string[];
  clinic_id: string | null;
  unit: string;
  density_g_ml: number;
}

/** Búsqueda de alimentos (catálogo base + propios) para el editor de recetas. */
export async function searchFoods(query: string): Promise<FoodHit[]> {
  await requireNutritionist();
  const term = query.trim().slice(0, 60).replace(/[%_,()]/g, " ");
  if (term.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("foods")
    .select(FOOD_COMPOSITION_COLUMNS)
    .ilike("name", `%${term}%`)
    .order("name")
    .limit(12);
  return (data ?? []) as FoodHit[];
}

// ---------------------------------------------------------------------------
// Recetas
// ---------------------------------------------------------------------------
const ingredientSchema = z.object({
  food_id: uuid,
  grams: z.coerce.number().gt(0, "Gramos > 0").max(5000, "Máximo 5000 g"),
  note: z.string().trim().max(120).optional().default(""),
});

const recipeSchema = z.object({
  name: z.string().trim().min(2, "Mínimo 2 caracteres").max(140),
  meal_types: z.array(z.enum(values(MEAL_TYPE_OPTIONS))).default([]),
  servings: optionalNumber(1, 50, "Raciones").pipe(z.number().int("Número entero").nullable()),
  prep_minutes: optionalNumber(0, 1440, "Tiempo").pipe(z.number().int("Número entero").nullable()),
  instructions: optionalText(20000),
  notes: optionalText(2000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  ingredients: z.array(ingredientSchema).min(1, "Añade al menos un ingrediente").max(60),
});

function parseRecipeForm(fd: FormData) {
  let ingredients: unknown = [];
  try {
    ingredients = JSON.parse(String(fd.get("ingredients") ?? "[]"));
  } catch {
    ingredients = null;
  }
  return recipeSchema.safeParse({
    name: fd.get("name"),
    meal_types: fd.getAll("meal_types"),
    servings: fd.get("servings"),
    prep_minutes: fd.get("prep_minutes"),
    instructions: fd.get("instructions"),
    notes: fd.get("notes"),
    tags: String(fd.get("tags") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    ingredients,
  });
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function uploadPhoto(recipeId: string, clinicId: string, file: File): Promise<string | null> {
  const ext = PHOTO_TYPES[file.type];
  if (!ext || file.size > 5 * 1024 * 1024) return null;
  const supabase = await createClient();
  const path = `${clinicId}/${recipeId}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("recipe-photos").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return null;
  await supabase.from("recipes").update({ photo_path: path }).eq("id", recipeId);
  return path;
}

export async function saveRecipe(recipeId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireNutritionist();
  if (recipeId && !uuid.safeParse(recipeId).success) return { ok: false, message: "Receta no válida" };
  const parsed = parseRecipeForm(formData);
  if (!parsed.success) return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const { ingredients, ...recipe } = parsed.data;

  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0 && (!PHOTO_TYPES[photo.type] || photo.size > 5 * 1024 * 1024)) {
    return { ok: false, fieldErrors: { photo: ["La foto debe ser JPG, PNG o WebP y pesar menos de 5 MB"] } };
  }

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_recipe", {
    ...(recipeId ? { p_id: recipeId } : {}),
    p_recipe: { ...recipe, servings: recipe.servings ?? 1 },
    p_ingredients: ingredients,
  });
  if (error || !id) {
    return { ok: false, message: error?.code === "P0002" ? "Receta no encontrada." : "No se pudo guardar la receta." };
  }

  let photoWarning = false;
  if (photo instanceof File && photo.size > 0) {
    photoWarning = !(await uploadPhoto(id, user.clinicId, photo));
  }
  if (formData.get("remove_photo") === "on" && recipeId) {
    await supabase.from("recipes").update({ photo_path: null }).eq("id", recipeId);
  }
  revalidatePath("/recetario");
  redirect(`/recetario/${id}?guardada=1${photoWarning ? "&foto=error" : ""}`);
}

export async function duplicateRecipe(recipeId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(recipeId).success) return { ok: false, message: "Receta no válida" };
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recipes")
    .select("name, meal_types, servings, prep_minutes, instructions, tags, notes, recipe_ingredients(food_id, grams, note, position)")
    .eq("id", recipeId)
    .order("position", { referencedTable: "recipe_ingredients" })
    .maybeSingle();
  if (!r) return { ok: false, message: "Receta no encontrada." };
  const { recipe_ingredients, ...rest } = r;
  const { data: id, error } = await supabase.rpc("save_recipe", {
    p_recipe: { ...rest, name: `${rest.name} (copia)`.slice(0, 140) },
    p_ingredients: recipe_ingredients.map((i) => ({ food_id: i.food_id, grams: i.grams, note: i.note ?? "" })),
  });
  if (error || !id) return { ok: false, message: "No se pudo duplicar." };
  revalidatePath("/recetario");
  redirect(`/recetario/${id}/editar?duplicada=1`);
}

export async function deleteRecipe(recipeId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(recipeId).success) return { ok: false, message: "Receta no válida" };
  const supabase = await createClient();
  const { data: r } = await supabase.from("recipes").select("photo_path").eq("id", recipeId).maybeSingle();
  const { error } = await supabase.from("recipes").delete().eq("id", recipeId);
  if (error) return { ok: false, message: "No se pudo eliminar." };
  if (r?.photo_path) await supabase.storage.from("recipe-photos").remove([r.photo_path]);
  revalidatePath("/recetario");
  redirect("/recetario?eliminada=1");
}

// ---------------------------------------------------------------------------
// Alimentos propios
// ---------------------------------------------------------------------------
const foodSchema = z
  .object({
    name: z.string().trim().min(2, "Mínimo 2 caracteres").max(120),
    category: z.enum(values(FOOD_CATEGORY_OPTIONS)),
    origin: z.enum(values(FOOD_ORIGIN_OPTIONS)),
    kcal: optionalNumber(0, 950, "Energía").pipe(z.number({ error: "Obligatorio" })),
    protein_g: optionalNumber(0, 100, "Proteínas").pipe(z.number({ error: "Obligatorio" })),
    carbs_g: optionalNumber(0, 100, "Hidratos").pipe(z.number({ error: "Obligatorio" })),
    sugars_g: optionalNumber(0, 100, "Azúcares"),
    fat_g: optionalNumber(0, 100, "Grasas").pipe(z.number({ error: "Obligatorio" })),
    sat_fat_g: optionalNumber(0, 100, "Saturadas"),
    fiber_g: optionalNumber(0, 100, "Fibra").transform((v) => v ?? 0),
    salt_g: optionalNumber(0, 100, "Sal"),
    allergens: z.array(z.enum(values(ALLERGEN_OPTIONS))).default([]),
    unit: z.enum(["g", "ml"]).default("g"),
  })
  .superRefine((f, ctx) => {
    if (f.protein_g + f.carbs_g + f.fat_g + f.fiber_g > 100) {
      ctx.addIssue({ code: "custom", path: ["fat_g"], message: "Los macronutrientes no pueden superar 100 g por 100 g" });
    }
    if (f.sugars_g != null && f.sugars_g > f.carbs_g) {
      ctx.addIssue({ code: "custom", path: ["sugars_g"], message: "Los azúcares no pueden superar los hidratos" });
    }
    if (f.sat_fat_g != null && f.sat_fat_g > f.fat_g) {
      ctx.addIssue({ code: "custom", path: ["sat_fat_g"], message: "Las saturadas no pueden superar las grasas" });
    }
    // Coherencia energética (factores de Atwater, tolerancia 15 %)
    const atwater = f.protein_g * 4 + f.carbs_g * 4 + f.fat_g * 9 + f.fiber_g * 2;
    if (atwater > 20 && Math.abs(atwater - f.kcal) / atwater > 0.15) {
      ctx.addIssue({
        code: "custom",
        path: ["kcal"],
        message: `No cuadra con los macronutrientes (≈ ${Math.round(atwater)} kcal). Revisa los valores de la etiqueta.`,
      });
    }
  });

export type CreateFoodState = ActionState & { food?: FoodHit };

export async function createFood(_prev: CreateFoodState, formData: FormData): Promise<CreateFoodState> {
  await requireNutritionist();
  const parsed = foodSchema.safeParse({ ...Object.fromEntries(formData), allergens: formData.getAll("allergens") });
  if (!parsed.success) return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("foods")
    .insert({ ...parsed.data, clinic_id: "00000000-0000-0000-0000-000000000000" })
    .select(FOOD_COMPOSITION_COLUMNS)
    .single();
  if (error || !data) return { ok: false, message: "No se pudo guardar el alimento." };
  revalidatePath("/recetario/alimentos");
  return { ok: true, message: `«${parsed.data.name}» añadido a tus alimentos.`, food: data as unknown as FoodHit };
}

export async function deleteFood(foodId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(foodId).success) return { ok: false, message: "Alimento no válido" };
  const supabase = await createClient();
  const { error, count } = await supabase.from("foods").delete({ count: "exact" }).eq("id", foodId);
  if (error) {
    return {
      ok: false,
      message: error.code === "23503" ? "Este alimento se usa en alguna receta: quítalo de ellas antes de borrarlo." : "No se pudo eliminar.",
    };
  }
  if (!count) return { ok: false, message: "Solo puedes eliminar tus propios alimentos." };
  revalidatePath("/recetario/alimentos");
  return { ok: true, message: "Alimento eliminado." };
}
