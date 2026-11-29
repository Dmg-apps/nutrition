import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LabUpload } from "@/components/labs/lab-upload";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, EmptyState, PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { activePatientOptions } from "@/lib/agenda/queries";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Analíticas" };

const STATUS = {
  subido: ["Subido", "neutral"],
  extraido: ["Pendiente de confirmar", "warning"],
  confirmado: ["Confirmado", "sage"],
  error: ["Error", "danger"],
} as const;
const DOC = { analitica_sangre: "Analítica de sangre", analitica_orina: "Análisis de orina", informe_medico: "Informe médico", otro: "Otro estudio" } as const;

export default async function LabsPage({ searchParams }: { searchParams: Promise<{ paciente?: string }> }) {
  const { paciente } = await searchParams;
  const user = await requireNutritionist();
  const supabase = await createClient();
  const patients = await activePatientOptions();
  let q = supabase
    .from("lab_reports")
    .select("id, file_name, doc_type, status, report_date, created_at, patient:patients(id, first_name, last_name), lab_results(status)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (paciente && /^[0-9a-f-]{36}$/.test(paciente)) q = q.eq("patient_id", paciente);
  const { data: reports } = await q;

  return (
    <>
      <PageHeader title="Analíticas y documentos" description="Sube analíticas e informes. La IA transcribe los datos; tú los verificas y confirmas antes de usarlos." />
      <Alert tone="warning" className="mb-6" title="Versión de pruebas">
        Con la IA gratuita de Google, sube únicamente documentos ficticios: Google puede usar los datos enviados.
      </Alert>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-white">
          {!reports?.length ? (
            <EmptyState icon={FlaskConical} title="Sin documentos" description="Sube la primera analítica de un paciente." />
          ) : (
            <table className="w-full text-[13px]">
              <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
                <tr>
                  <th className="py-2 pl-4 pr-3 font-medium">Documento</th>
                  <th className="hidden px-3 py-2 font-medium sm:table-cell">Paciente</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="hidden py-2 pl-3 pr-4 text-right font-medium md:table-cell">Fuera de rango</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                {reports.map((r) => {
                  const pt = r.patient as unknown as { first_name: string; last_name: string } | null;
                  const out = r.lab_results.filter((x) => x.status === "alto" || x.status === "bajo").length;
                  const [label, tone] = STATUS[r.status as keyof typeof STATUS];
                  return (
                    <tr key={r.id} className="relative hover:bg-sand-50">
                      <td className="py-2.5 pl-4 pr-3">
                        <Link href={`/analiticas/${r.id}`} className="font-medium after:absolute after:inset-0">
                          {DOC[r.doc_type as keyof typeof DOC]}
                        </Link>
                        <span className="block text-[11px] text-ink-faint">
                          {r.report_date ? formatDate(r.report_date) : formatDate(r.created_at)} · {r.file_name}
                        </span>
                      </td>
                      <td className="hidden px-3 py-2.5 text-ink-soft sm:table-cell">{pt ? `${pt.first_name} ${pt.last_name}` : "—"}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={tone}>{label}</Badge>
                      </td>
                      <td className="tabular hidden py-2.5 pl-3 pr-4 text-right md:table-cell">{r.lab_results.length ? out : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Subir documento</CardTitle>
            <CardDescription>Se guarda cifrado en reposo en un almacenamiento privado de la consulta.</CardDescription>
          </CardHeader>
          <CardContent>
            <LabUpload clinicId={user.clinicId} patients={patients} initialPatient={patients.some((p) => p.id === paciente) ? paciente : undefined} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
