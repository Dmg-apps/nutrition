import { Clock, Users } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FlashToast } from "@/components/patients/flash-toast";
import { RecipeActions } from "@/components/recipes/recipe-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, Stat } from "@/components/ui/misc";
import { DIET_LABEL_TEXT, deriveDietLabels, divide, energySplit, recipeAllergens, rounded, totalsFor } from "@/lib/nutrition/recipes";
import { ALLERGEN_OPTIONS, labelOf } from "@/lib/patients/constants";
import { MEAL_TYPE_OPTIONS } from "@/lib/recipes/constants";
import { getRecipe, signedPhotoUrls } from "@/lib/recipes/queries";
import { formatNumber } from "@/lib/utils";
import { formatQty } from "@/lib/nutrition/units";

export const metadata: Metadata = { title: "Receta" };

export default async function RecipePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ guardada?: string; foto?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const recipe = await getRecipe(id);
  if (!recipe) notFound();

  const input = recipe.recipe_ingredients.map((i) => ({ grams: Number(i.grams), food: i.food }));
  const total = totalsFor(input);
  const perServing = rounded(divide(total, recipe.servings));
  const totalR = rounded(total);
  const split = energySplit(total);
  const labels = deriveDietLabels(input);
  const allergens = recipeAllergens(input);
  const photos = await signedPhotoUrls(recipe.photo_path ? [recipe.photo_path] : []);
  const photo = recipe.photo_path ? photos[recipe.photo_path] : null;
  const steps = (recipe.instructions ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

  return (
    <>
      {sp.guardada && <FlashToast message="Receta guardada." />}
      {sp.foto === "error" && (
        <Alert tone="warning" className="mb-4">
          La receta se ha guardado, pero no se pudo subir la foto. Inténtalo de nuevo desde «Editar».
        </Alert>
      )}

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="size-20 shrink-0 rounded-lg border border-sand-200 object-cover" />
          )}
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.015em]">{recipe.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-muted">
              <span>{recipe.meal_types.length ? recipe.meal_types.map((m) => labelOf(MEAL_TYPE_OPTIONS, m)).join(" · ") : "Sin categoría"}</span>
              <span className="flex items-center gap-1">
                <Users className="size-3.5" aria-hidden /> {recipe.servings} {recipe.servings === 1 ? "ración" : "raciones"}
              </span>
              {recipe.prep_minutes != null && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden /> {recipe.prep_minutes} min
                </span>
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {labels.map((l) => (
                <Badge key={l} tone="sage">
                  {DIET_LABEL_TEXT[l]}
                </Badge>
              ))}
              {recipe.tags.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
          </div>
        </div>
        <RecipeActions recipeId={recipe.id} name={recipe.name} />
      </div>

      {allergens.length > 0 && (
        <Alert tone="danger" className="mb-6" title="Contiene alérgenos">
          {allergens.map((a) => labelOf(ALLERGEN_OPTIONS, a)).join(" · ")}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Ingredientes</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
                  <tr>
                    <th className="py-2 pl-4 pr-3 font-medium">Alimento</th>
                    <th className="px-3 py-2 text-right font-medium">Cantidad</th>
                    <th className="px-3 py-2 text-right font-medium">kcal</th>
                    <th className="px-3 py-2 text-right font-medium">Prot.</th>
                    <th className="px-3 py-2 text-right font-medium">Hidr.</th>
                    <th className="py-2 pl-3 pr-4 text-right font-medium">Grasas</th>
                  </tr>
                </thead>
                <tbody className="tabular divide-y divide-sand-200">
                  {recipe.recipe_ingredients.map((i) => {
                    const f = Number(i.grams) / 100;
                    return (
                      <tr key={i.id}>
                        <td className="py-2 pl-4 pr-3">
                          {i.food.name}
                          {i.note && <span className="text-ink-muted"> · {i.note}</span>}
                        </td>
                        <td className="px-3 py-2 text-right">{formatQty(Number(i.grams), i.food)}</td>
                        <td className="px-3 py-2 text-right">{Math.round(Number(i.food.kcal) * f)}</td>
                        <td className="px-3 py-2 text-right">{formatNumber(Number(i.food.protein_g) * f)}</td>
                        <td className="px-3 py-2 text-right">{formatNumber(Number(i.food.carbs_g) * f)}</td>
                        <td className="py-2 pl-3 pr-4 text-right">{formatNumber(Number(i.food.fat_g) * f)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="tabular border-t border-sand-200 font-medium">
                  <tr>
                    <td className="py-2 pl-4 pr-3">Total receta</td>
                    <td className="px-3 py-2 text-right">{totalR.grams} g</td>
                    <td className="px-3 py-2 text-right">{totalR.kcal}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(totalR.protein_g)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(totalR.carbs_g)}</td>
                    <td className="py-2 pl-3 pr-4 text-right">{formatNumber(totalR.fat_g)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Preparación</CardTitle>
            </CardHeader>
            <CardContent>
              {steps.length ? (
                <ol className="grid gap-3 text-[13px] leading-relaxed text-ink-soft">
                  {steps.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="tabular flex size-5 shrink-0 items-center justify-center rounded-full bg-sand-100 text-[11px] font-semibold text-ink-soft">
                        {i + 1}
                      </span>
                      {s}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[13px] text-ink-faint">Sin pasos de preparación.</p>
              )}
              {recipe.notes && <p className="mt-4 border-t border-sand-200 pt-4 text-xs text-ink-muted">Notas: {recipe.notes}</p>}
            </CardContent>
          </Card>
        </div>

        <aside className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Por ración</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="tabular text-3xl font-semibold tracking-tight">
                {perServing.kcal} <span className="text-sm font-normal text-ink-muted">kcal</span>
              </p>
              <div>
                <div className="flex h-2 overflow-hidden rounded-full bg-sand-100">
                  <span className="bg-sage-700" style={{ width: `${split.protein}%` }} />
                  <span className="bg-sage-400" style={{ width: `${split.carbs}%` }} />
                  <span className="bg-sage-200" style={{ width: `${split.fat}%` }} />
                </div>
                <p className="tabular mt-1.5 text-[11px] text-ink-muted">
                  P {split.protein} % · H {split.carbs} % · G {split.fat} %
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <Stat label="Proteínas" value={`${formatNumber(perServing.protein_g)} g`} />
                <Stat label="Hidratos" value={`${formatNumber(perServing.carbs_g)} g`} hint={`Azúcares ${formatNumber(perServing.sugars_g)} g`} />
                <Stat label="Grasas" value={`${formatNumber(perServing.fat_g)} g`} hint={`Saturadas ${formatNumber(perServing.sat_fat_g)} g`} />
                <Stat label="Fibra" value={`${formatNumber(perServing.fiber_g)} g`} />
                <Stat label="Sal" value={`${formatNumber(perServing.salt_g)} g`} />
                <Stat label="Peso" value={`${perServing.grams} g`} />
              </div>
              <p className="text-[11px] leading-relaxed text-ink-faint">
                Calculado con USDA SR28, Ciqual (Anses) y tus alimentos propios. Hidratos disponibles (sin fibra), criterio UE.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
