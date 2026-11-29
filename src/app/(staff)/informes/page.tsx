import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Informes" };

export default async function ReportsPage() {
  const supabase = await createClient();
  const [{ data: patients }, { data: plans }, { data: measures }] = await Promise.all([
    supabase.from("patients").select("id, first_name, last_name").is("archived_at", null).order("last_name"),
    supabase.from("diet_plans").select("id, patient_id, title, status, approved_at, created_at").order("created_at", { ascending: false }),
    supabase.from("measurements").select("patient_id"),
  ]);
  const count = new Map<string, number>();
  for (const m of measures ?? []) count.set(m.patient_id, (count.get(m.patient_id) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="Informes"
        description="Documentos PDF con tu logo y tus datos profesionales: plan nutricional, menú, lista de la compra, recomendaciones y resumen de evolución."
        actions={
          <Link href="/configuracion" className="text-xs font-medium text-ink-muted hover:text-ink">
            Logo y datos profesionales →
          </Link>
        }
      />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
        {!patients?.length ? (
          <EmptyState icon={FileText} title="Sin pacientes" />
        ) : (
          <table className="w-full text-[13px]">
            <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
              <tr>
                <th className="py-2 pl-4 pr-3 font-medium">Paciente</th>
                <th className="px-3 py-2 font-medium">Plan nutricional (menú, recomendaciones, lista de la compra)</th>
                <th className="py-2 pl-3 pr-4 font-medium">Resumen de evolución</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-200">
              {patients.map((p) => {
                const pp = (plans ?? []).filter((x) => x.patient_id === p.id);
                const current = pp.find((x) => x.status === "aprobado") ?? pp[0];
                const n = count.get(p.id) ?? 0;
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pl-4 pr-3 font-medium">
                      {p.first_name} {p.last_name}
                    </td>
                    <td className="px-3 py-2.5">
                      {current ? (
                        <Link href={`/dietas/${current.id}`} className="inline-flex items-center gap-2 hover:underline">
                          {current.title}
                          <Badge tone={current.status === "aprobado" ? "sage" : "warning"}>
                            {current.status === "aprobado" ? `Aprobado ${formatDate(current.approved_at)}` : "Borrador"}
                          </Badge>
                        </Link>
                      ) : (
                        <Link href={`/dietas/nuevo?paciente=${p.id}`} className="text-xs text-ink-muted hover:text-ink">
                          Sin plan · crear uno
                        </Link>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 pr-4">
                      {n ? (
                        <Link href={`/pacientes/${p.id}?tab=antropometria`} className="hover:underline">
                          {n} mediciones
                        </Link>
                      ) : (
                        <span className="text-xs text-ink-faint">Sin mediciones</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-2 text-xs text-ink-faint">Abre el plan o la evolución y pulsa «PDF». Los documentos se generan en tu navegador.</p>
    </>
  );
}
