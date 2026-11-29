import "server-only";
import type { FoodHit } from "@/app/actions/recipes";
import { createClient } from "@/lib/supabase/server";
import { FOOD_COMPOSITION_COLUMNS } from "./constants";

export interface RecipeWithIngredients {
  id: string;
  name: string;
  meal_types: string[];
  servings: number;
  prep_minutes: number | null;
  instructions: string | null;
  notes: string | null;
  tags: string[];
  photo_path: string | null;
  updated_at: string;
  recipe_ingredients: Array<{ id: string; grams: number; note: string | null; position: number; food: FoodHit }>;
}

const SELECT = `id, name, meal_types, servings, prep_minutes, instructions, notes, tags, photo_path, updated_at,
  recipe_ingredients(id, grams, note, position, food:foods(${FOOD_COMPOSITION_COLUMNS}))`;

export async function listRecipes(opts: { q?: string; meal?: string }): Promise<RecipeWithIngredients[]> {
  const supabase = await createClient();
  let query = supabase.from("recipes").select(SELECT).order("name").limit(300);
  if (opts.meal) query = query.contains("meal_types", [opts.meal]);
  const term = (opts.q ?? "").trim().slice(0, 60).replace(/[%_,()]/g, " ");
  if (term) {
    // Por nombre de receta o por ingrediente.
    const { data: foods } = await supabase.from("foods").select("id").ilike("name", `%${term}%`).limit(200);
    const foodIds = (foods ?? []).map((f) => f.id);
    let recipeIds: string[] = [];
    if (foodIds.length) {
      const { data: ri } = await supabase.from("recipe_ingredients").select("recipe_id").in("food_id", foodIds);
      recipeIds = [...new Set((ri ?? []).map((r) => r.recipe_id))];
    }
    query = recipeIds.length ? query.or(`name.ilike.%${term}%,id.in.(${recipeIds.join(",")})`) : query.ilike("name", `%${term}%`);
  }
  const { data } = await query;
  return (data ?? []) as unknown as RecipeWithIngredients[];
}

export async function getRecipe(id: string): Promise<RecipeWithIngredients | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("recipes")
    .select(SELECT)
    .eq("id", id)
    .order("position", { referencedTable: "recipe_ingredients" })
    .maybeSingle();
  return (data as unknown as RecipeWithIngredients) ?? null;
}

/** URL firmada temporal (1 h) para fotos del bucket privado. */
export async function signedPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("recipe-photos").createSignedUrls(paths, 3600);
  const out: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}
