import { Plus, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FlashToast } from "@/components/patients/flash-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Generador de dietas" };

const STATUS_TONE = { borrador: "warning", aprobado: "sage", archivado: "neutral" } as const;
const STATUS_TEXT = { borrador: "Borrador", aprobado: "Aprobado", archivado: "Archivado" } as const;

export default async function DietsPage({ searchParams }: { searchParams: Promise<{ estado?: string; eliminado?: string }> }) {
  const { estado = "", eliminado } = await searchParams;
  const supabase = await createClient();
  let q = supabase
    .from("diet_plans")
    .select("id, title, status, version, days, meals_per_day, generator, created_at, approved_at, patient:patients(id, first_name, last_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (estado === "borrador" || estado === "aprobado" || estado === "archivado") q = q.eq("status", estado);
  const { data: plans } = await q;

  return (
    <>
      {eliminado && <FlashToast message="Borrador eliminado." />}
      <PageHeader
        title="Planes nutricionales"
        description="Crea planes con IA o desde una plantilla. Ningún plan llega al paciente sin tu aprobación."
        actions={
          <Button asChild>
            <Link href="/dietas/nuevo">
              <Plus /> Nuevo plan
            </Link>
          </Button>
        }
      />
      <div className="mb-3 flex w-fit gap-0.5 rounded-md bg-sand-100 p-0.5 text-xs">
        {[
          ["", "Todos"],
          ["borrador", "Borradores"],
          ["aprobado", "Aprobados"],
          ["archivado", "Archivados"],
        ].map(([v, l]) => (
          <Link
            key={v}
            href={v ? `/dietas?estado=${v}` : "/dietas"}
            className={cn("rounded px-2.5 py-1 font-medium", estado === v ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-muted hover:text-ink")}
          >
            {l}
          </Link>
        ))}
      </div>
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
        {!plans?.length ? (
          <EmptyState
            icon={Sparkles}
            title="Aún no hay planes"
            description="Genera el primero: los requerimientos, alergias y preferencias del paciente se tienen en cuenta automáticamente."
            action={
              <Button asChild>
                <Link href="/dietas/nuevo">
                  <Plus /> Nuevo plan
                </Link>
              </Button>
            }
          />
        ) : (
          <table className="w-full text-[13px]">
            <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
              <tr>
                <th className="py-2 pl-4 pr-3 font-medium">Plan</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Paciente</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Duración</th>
                <th className="py-2 pl-3 pr-4 text-right font-medium">Creado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {plans.map((p) => {
                const pt = p.patient as unknown as { first_name: string; last_name: string } | null;
                return (
                  <tr key={p.id} className="relative hover:bg-sand-50">
                    <td className="py-2.5 pl-4 pr-3">
                      <Link href={`/dietas/${p.id}`} className="font-medium after:absolute after:inset-0">
                        {p.title}
                      </Link>
                      <span className="ml-2 text-[11px] text-ink-faint">v{p.version}</span>
                      {p.generator === "ia" && <Sparkles className="ml-1.5 inline size-3 text-info-700" aria-label="Propuesto con IA" />}
                    </td>
                    <td className="hidden px-3 py-2.5 text-ink-soft md:table-cell">{pt ? `${pt.first_name} ${pt.last_name}` : "—"}</td>
                    <td className="px-3 py-2.5">
                      <Badge tone={STATUS_TONE[p.status]}>{STATUS_TEXT[p.status]}</Badge>
                    </td>
                    <td className="tabular hidden px-3 py-2.5 text-ink-soft sm:table-cell">
                      {p.days} d · {p.meals_per_day} comidas
                    </td>
                    <td className="tabular py-2.5 pl-3 pr-4 text-right text-xs text-ink-muted">{formatDate(p.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
