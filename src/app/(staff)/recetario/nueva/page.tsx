import type { Metadata } from "next";
import { saveRecipe } from "@/app/actions/recipes";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Nueva receta" };

export default function NewRecipePage() {
  return (
    <>
      <PageHeader title="Nueva receta" description="Los valores nutricionales se calculan en tiempo real a partir de la base de alimentos." />
      <RecipeForm action={saveRecipe.bind(null, null)} cancelHref="/recetario" submitLabel="Guardar receta" />
    </>
  );
}
