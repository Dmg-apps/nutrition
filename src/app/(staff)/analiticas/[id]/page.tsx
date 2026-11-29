import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultsEditor } from "@/components/labs/results-editor";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/gemini";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Analítica" };

const DOC = { analitica_sangre: "Analítica de sangre", analitica_orina: "Análisis de orina", informe_medico: "Informe médico", otro: "Otro estudio" } as const;

export default async function LabReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("lab_reports")
    .select("*, patient:patients(id, first_name, last_name), lab_results(id, biomarker, value_num, value_text, unit, ref_text, ai_comment, source_page, edited, position)")
    .eq("id", id)
    .order("position", { referencedTable: "lab_results" })
    .maybeSingle();
  if (!report) notFound();
  const { data: signed } = await supabase.storage.from("lab-documents").createSignedUrl(report.file_path, 600);
  const patient = report.patient as unknown as { id: string; first_name: string; last_name: string } | null;
  const interpretation = report.interpretation as { resumen: string; a_valorar: string[] } | null;
  const fmt = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

  return (
    <>
      <div className="mb-5 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-[-0.015em]">{DOC[report.doc_type as keyof typeof DOC]}</h1>
            <Badge tone={report.status === "confirmado" ? "sage" : report.status === "error" ? "danger" : "warning"}>
              {report.status === "confirmado" ? "Confirmado" : report.status === "extraido" ? "Pendiente de confirmar" : report.status === "error" ? "Error" : "Subido"}
            </Badge>
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">
            {patient && (
              <Link href={`/pacientes/${patient.id}`} className="inline-flex items-center gap-0.5 font-medium text-ink hover:underline">
                {patient.first_name} {patient.last_name} <ArrowUpRight className="size-3" />
              </Link>
            )}
            {report.report_date && ` · ${formatDate(report.report_date)}`}
            {report.lab_name && ` · ${report.lab_name}`}
            {report.confirmed_at && ` · confirmado el ${formatDate(report.confirmed_at)}`}
          </p>
        </div>
      </div>
      {report.status === "error" && report.error_message && (
        <Alert tone="danger" className="mb-4">
          {report.error_message}
        </Alert>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className="overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-sand-50">
          <div className="flex items-center justify-between border-b border-sand-200 bg-white px-4 py-2 text-xs">
            <span className="truncate text-ink-muted">{report.file_name}</span>
            {signed?.signedUrl && (
              <a href={signed.signedUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-ink hover:underline">
                Abrir original
              </a>
            )}
          </div>
          {signed?.signedUrl ? (
            report.mime_type === "application/pdf" ? (
              <iframe src={signed.signedUrl} title="Documento original" className="h-[70vh] w-full bg-white" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signed.signedUrl} alt="Documento original" className="max-h-[70vh] w-full object-contain" />
            )
          ) : (
            <p className="p-6 text-xs text-ink-muted">No se pudo cargar el documento.</p>
          )}
        </section>
        <ResultsEditor
          reportId={report.id}
          status={report.status}
          aiReady={aiConfigured()}
          interpretation={interpretation}
          initialRows={[...report.lab_results]
            .sort((a, b) => a.position - b.position)
            .map((r) => ({
              key: r.id,
              biomarker: r.biomarker,
              value: r.value_num !== null ? fmt(Number(r.value_num)) : (r.value_text ?? ""),
              unit: r.unit ?? "",
              ref_text: r.ref_text ?? "",
              ai_comment: r.ai_comment ?? "",
              source_page: r.source_page,
              edited: r.edited,
            }))}
        />
      </div>
    </>
  );
}
