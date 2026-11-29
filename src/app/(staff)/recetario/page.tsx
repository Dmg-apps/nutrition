import { ChefHat, Clock, Plus, Search, Wheat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlashToast } from "@/components/patients/flash-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DIET_LABEL_TEXT, deriveDietLabels, divide, rounded, totalsFor, type DietLabel } from "@/lib/nutrition/recipes";
import { MEAL_TYPE_OPTIONS } from "@/lib/recipes/constants";
import { listRecipes, signedPhotoUrls } from "@/lib/recipes/queries";
import { labelOf } from "@/lib/patients/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Recetario" };

type Search = { q?: string; categoria?: string; etiqueta?: string; eliminada?: string };

export default async function RecipesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", categoria = "", etiqueta = "", eliminada } = await searchParams;
  const recipes = await listRecipes({ q, meal: MEAL_TYPE_OPTIONS.some((m) => m.value === categoria) ? categoria : undefined });

  const enriched = recipes.map((r) => {
    const input = r.recipe_ingredients.map((i) => ({ grams: Number(i.grams), food: i.food }));
    return { ...r, perServing: rounded(divide(totalsFor(input), r.servings)), labels: deriveDietLabels(input) };
  });
  const allTags = [...new Set(enriched.flatMap((r) => r.tags))].sort();
  const filtered = etiqueta
    ? enriched.filter((r) => r.labels.includes(etiqueta as DietLabel) || r.tags.includes(etiqueta))
    : enriched;
  const photos = await signedPhotoUrls(filtered.map((r) => r.photo_path).filter((p): p is string => !!p));

  return (
    <>
      {eliminada && <FlashToast message="Receta eliminada." />}
      <PageHeader
        title="Recetario"
        description="Tus recetas privadas, con valores nutricionales calculados a partir de la base de alimentos."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/recetario/alimentos">
                <Wheat /> Alimentos
              </Link>
            </Button>
            <Button asChild>
              <Link href="/recetario/nueva">
                <Plus /> Nueva receta
              </Link>
            </Button>
          </>
        }
      />

      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden />
          <Input name="q" defaultValue={q} placeholder="Buscar por nombre o ingrediente" className="pl-8" aria-label="Buscar recetas" />
        </div>
        <Select name="categoria" defaultValue={categoria} aria-label="Categoría" className="sm:w-48">
          <option value="">Todas las categorías</option>
          {MEAL_TYPE_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </Select>
        <Select name="etiqueta" defaultValue={etiqueta} aria-label="Etiqueta" className="sm:w-48">
          <option value="">Todas las etiquetas</option>
          {Object.entries(DIET_LABEL_TEXT).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>

      {filtered.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-sand-200 bg-white">
          <EmptyState
            icon={ChefHat}
            title={q || categoria || etiqueta ? "Sin resultados" : "Tu recetario está vacío"}
            description={q || categoria || etiqueta ? "Prueba con otros filtros." : "Crea tu primera receta: los valores nutricionales se calculan solos."}
            action={
              !(q || categoria || etiqueta) ? (
                <Button asChild>
                  <Link href="/recetario/nueva">
                    <Plus /> Nueva receta
                  </Link>
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recetario/${r.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white transition-colors hover:border-sand-300"
              >
                <div className="relative aspect-[16/9] bg-sand-50">
                  {r.photo_path && photos[r.photo_path] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photos[r.photo_path]} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-ink-faint">
                      <ChefHat className="size-6" aria-hidden />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  <div>
                    <p className="font-medium leading-snug text-ink group-hover:underline group-hover:underline-offset-2">{r.name}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {r.meal_types.length ? r.meal_types.map((m) => labelOf(MEAL_TYPE_OPTIONS, m)).join(" · ") : "Sin categoría"}
                    </p>
                  </div>
                  <div className="tabular mt-auto flex items-center gap-3 text-xs text-ink-soft">
                    <span className="font-semibold text-ink">{r.perServing.kcal} kcal</span>
                    <span>P {r.perServing.protein_g}</span>
                    <span>H {r.perServing.carbs_g}</span>
                    <span>G {r.perServing.fat_g}</span>
                    {r.prep_minutes != null && (
                      <span className="ml-auto flex items-center gap-1 text-ink-muted">
                        <Clock className="size-3" aria-hidden /> {r.prep_minutes} min
                      </span>
                    )}
                  </div>
                  <div className={cn("flex flex-wrap gap-1", !r.labels.length && !r.tags.length && "hidden")}>
                    {r.labels.slice(0, 3).map((l) => (
                      <Badge key={l} tone="sage">
                        {DIET_LABEL_TEXT[l]}
                      </Badge>
                    ))}
                    {r.tags.slice(0, 2).map((t) => (
                      <Badge key={t}>{t}</Badge>
                    ))}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > 0 && <p className="mt-3 text-xs text-ink-faint">{filtered.length} recetas · valores por ración</p>}
    </>
  );
}
