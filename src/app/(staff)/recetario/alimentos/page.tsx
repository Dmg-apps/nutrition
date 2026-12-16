import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FoodDelete } from "@/components/recipes/food-delete";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { ALLERGEN_OPTIONS, labelOf } from "@/lib/patients/constants";
import { FOOD_CATEGORY_OPTIONS, FOOD_SOURCES_CREDIT, foodSourceLabel } from "@/lib/recipes/constants";
import { createClient } from "@/lib/supabase/server";
import { cn, formatNumber } from "@/lib/utils";
import { FoodForm } from "@/components/recipes/food-form";

export const metadata: Metadata = { title: "Alimentos" };

type Search = { q?: string; categoria?: string; origen?: string };

export default async function FoodsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", categoria = "", origen = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase
    .from("foods")
    .select("id, name, category, source, source_code, kcal, protein_g, carbs_g, fat_g, fiber_g, allergens, clinic_id")
    .order("name")
    .limit(400);
  const term = q.trim().slice(0, 60).replace(/[%_,()]/g, " ");
  if (term) query = query.ilike("name", `%${term}%`);
  if (FOOD_CATEGORY_OPTIONS.some((c) => c.value === categoria)) query = query.eq("category", categoria);
  if (origen === "propios") query = query.not("clinic_id", "is", null);
  if (origen === "base") query = query.is("clinic_id", null);
  const { data: foods } = await query;

  return (
    <>
      <PageHeader
        title="Alimentos"
        description={
          <>
            Catálogo base de {FOOD_SOURCES_CREDIT} más tus alimentos propios. Valores por 100 g; hidratos
            disponibles (sin fibra).
          </>
        }
        actions={
          <Button variant="outline" asChild>
            <Link href="/recetario">Volver al recetario</Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <form className="mb-3 flex flex-col gap-2 sm:flex-row" role="search">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint" aria-hidden />
              <Input name="q" defaultValue={q} placeholder="Buscar alimento" className="pl-8" aria-label="Buscar alimento" />
            </div>
            <Select name="categoria" defaultValue={categoria} aria-label="Categoría" className="sm:w-48">
              <option value="">Todas las categorías</option>
              {FOOD_CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
            <Select name="origen" defaultValue={origen} aria-label="Origen" className="sm:w-36">
              <option value="">Todos</option>
              <option value="base">Catálogo base</option>
              <option value="propios">Mis alimentos</option>
            </Select>
            <Button type="submit" variant="outline">
              Filtrar
            </Button>
          </form>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-sand-200 bg-white">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
                <tr>
                  <th className="py-2 pl-4 pr-3 font-medium">Alimento</th>
                  <th className="px-3 py-2 text-right font-medium">kcal</th>
                  <th className="px-3 py-2 text-right font-medium">Prot.</th>
                  <th className="px-3 py-2 text-right font-medium">Hidr.</th>
                  <th className="px-3 py-2 text-right font-medium">Grasas</th>
                  <th className="px-3 py-2 text-right font-medium">Fibra</th>
                  <th className="w-10 pr-3" />
                </tr>
              </thead>
              <tbody className="tabular divide-y divide-sand-200">
                {(foods ?? []).map((f) => (
                  <tr key={f.id} className={cn(f.clinic_id && "bg-sage-50/40")}>
                    <td className="py-2 pl-4 pr-3">
                      <p className="font-medium">{f.name}</p>
                      <p className="text-[11px] text-ink-faint">
                        {labelOf(FOOD_CATEGORY_OPTIONS, f.category)} · {f.clinic_id ? "Propio" : foodSourceLabel(f)}
                        {f.allergens.length > 0 && ` · ${f.allergens.map((a) => labelOf(ALLERGEN_OPTIONS, a)).join(", ")}`}
                      </p>
                    </td>
                    <td className="px-3 py-2 text-right">{Math.round(Number(f.kcal))}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(f.protein_g)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(f.carbs_g)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(f.fat_g)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(f.fiber_g)}</td>
                    <td className="pr-3 text-right">{f.clinic_id ? <FoodDelete foodId={f.id} name={f.name} /> : <Badge>Base</Badge>}</td>
                  </tr>
                ))}
                {!foods?.length && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-ink-muted">
                      Sin resultados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-faint">{foods?.length ?? 0} alimentos</p>
        </div>

        <Card className="h-fit lg:sticky lg:top-16">
          <CardHeader>
            <CardTitle>Añadir alimento propio</CardTitle>
            <CardDescription>Para productos que no estén en el catálogo. Comprobamos que la energía cuadre con los macros.</CardDescription>
          </CardHeader>
          <CardContent>
            <FoodForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
