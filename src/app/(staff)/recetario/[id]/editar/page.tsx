import { qtyText } from "@/lib/nutrition/units";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { saveRecipe } from "@/app/actions/recipes";
import { FlashToast } from "@/components/patients/flash-toast";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { PageHeader } from "@/components/ui/misc";
import { getRecipe, signedPhotoUrls } from "@/lib/recipes/queries";

export const metadata: Metadata = { title: "Editar receta" };

export default async function EditRecipePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ duplicada?: string }>;
}) {
  const { id } = await params;
  const { duplicada } = await searchParams;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();
  const photos = await signedPhotoUrls(recipe.photo_path ? [recipe.photo_path] : []);

  return (
    <>
      {duplicada && <FlashToast message="Receta duplicada. Ya puedes editar la copia." />}
      <PageHeader title={`Editar · ${recipe.name}`} />
      <RecipeForm
        action={saveRecipe.bind(null, recipe.id)}
        cancelHref={`/recetario/${recipe.id}`}
        submitLabel="Guardar cambios"
        initial={{
          name: recipe.name,
          meal_types: recipe.meal_types,
          servings: recipe.servings,
          prep_minutes: recipe.prep_minutes,
          instructions: recipe.instructions,
          notes: recipe.notes,
          tags: recipe.tags,
          photoUrl: recipe.photo_path ? (photos[recipe.photo_path] ?? null) : null,
          ingredients: recipe.recipe_ingredients.map((i) => ({ key: i.id, food: i.food, grams: qtyText(Number(i.grams), i.food), note: i.note ?? "" })),
        }}
      />
    </>
  );
}
