"use client";

import { CheckCircle2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Fragment, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteLabReport, extractLabReport, interpretLabReport, saveLabResults } from "@/app/actions/labs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { LAB_STATUS_LABEL, labStatus, parseLabNumber, parseRange, type LabStatus } from "@/lib/labs/parse";
import { useRouter } from "next/navigation";

export interface ResultRow {
  key: string;
  biomarker: string;
  value: string;
  unit: string;
  ref_text: string;
  ai_comment: string;
  source_page: number | null;
  edited: boolean;
}

const TONE: Record<LabStatus, "danger" | "warning" | "sage" | "neutral"> = { bajo: "warning", alto: "danger", normal: "sage", sin_rango: "neutral" };

export function ResultsEditor({
  reportId,
  status,
  initialRows,
  aiReady,
  interpretation,
}: {
  reportId: string;
  status: string;
  initialRows: ResultRow[];
  aiReady: boolean;
  interpretation: { resumen: string; a_valorar: string[] } | null;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const confirmed = status === "confirmado";

  const update = (k: string, patch: Partial<ResultRow>) => {
    setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch, edited: true } : r)));
    setDirty(true);
  };
  const payload = () =>
    rows.map((r) => ({ biomarker: r.biomarker, value: r.value, unit: r.unit, ref_text: r.ref_text, ai_comment: r.ai_comment, source_page: r.source_page, edited: r.edited }));
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      (r.ok ? toast.success : toast.error)(r.message ?? (r.ok ? "Hecho" : "Error"));
      if (r.ok) {
        setDirty(false);
        after?.();
        router.refresh();
      }
    });

  const counts = rows.reduce(
    (acc, r) => {
      const s = labStatus(parseLabNumber(r.value), parseRange(r.ref_text).low, parseRange(r.ref_text).high);
      acc[s]++;
      return acc;
    },
    { bajo: 0, alto: 0, normal: 0, sin_rango: 0 } as Record<LabStatus, number>,
  );

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          <Badge tone="danger">{counts.alto} altos</Badge>
          <Badge tone="warning">{counts.bajo} bajos</Badge>
          <Badge tone="sage">{counts.normal} en rango</Badge>
          {counts.sin_rango > 0 && <Badge>{counts.sin_rango} sin rango</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!confirmed && (
            <Button
              variant="outline"
              disabled={pending || !aiReady}
              onClick={() => run(() => extractLabReport(reportId), () => window.location.reload())}
              title={aiReady ? undefined : "La IA no está configurada"}
            >
              <Sparkles /> {rows.length ? "Volver a extraer con IA" : "Extraer datos con IA"}
            </Button>
          )}
          {!confirmed && (
            <Button variant="outline" disabled={pending || !dirty} onClick={() => run(() => saveLabResults(reportId, payload(), false))}>
              Guardar borrador
            </Button>
          )}
          {!confirmed && (
            <ConfirmDialog
              tone="primary"
              title="Confirmar resultados"
              description="Confirmas que has comprobado cada valor, unidad y rango con el documento original. Solo los resultados confirmados se usan en los planes del paciente."
              confirmLabel="Confirmar"
              onConfirm={async () => {
                const r = await saveLabResults(reportId, payload(), true);
                (r.ok ? toast.success : toast.error)(r.message);
                if (r.ok) router.refresh();
              }}
              trigger={
                <Button disabled={pending || rows.length === 0}>
                  <CheckCircle2 /> Confirmar resultados
                </Button>
              }
            />
          )}
          {confirmed && (
            <Button variant="outline" disabled={pending || !aiReady} onClick={() => run(() => interpretLabReport(reportId), () => window.location.reload())}>
              <Sparkles /> {interpretation ? "Regenerar interpretación" : "Generar interpretación IA"}
            </Button>
          )}
          {confirmed && (
            <Button variant="outline" disabled={pending} onClick={() => run(() => saveLabResults(reportId, payload(), false))}>
              Reabrir para corregir
            </Button>
          )}
          <ConfirmDialog
            title="Eliminar documento"
            description="Se borrarán el archivo y sus resultados. Esta acción no se puede deshacer."
            confirmLabel="Eliminar"
            onConfirm={async () => {
              const r = await deleteLabReport(reportId);
              (r.ok ? toast.success : toast.error)(r.message);
              if (r.ok) router.push("/analiticas");
            }}
            trigger={
              <Button variant="ghost" size="icon" aria-label="Eliminar documento" className="text-danger-600 hover:bg-danger-50">
                <Trash2 />
              </Button>
            }
          />
        </div>
      </div>

      {pending && <p className="text-xs text-ink-muted" aria-live="polite">Procesando…</p>}

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-sand-200 bg-white">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead className="border-b border-sand-200 bg-sand-50/60 text-left text-xs text-ink-muted">
            <tr>
              <th className="py-2 pl-4 pr-2 font-medium">Biomarcador</th>
              <th className="w-28 px-2 py-2 font-medium">Resultado</th>
              <th className="w-24 px-2 py-2 font-medium">Unidad</th>
              <th className="w-32 px-2 py-2 font-medium">Rango de referencia</th>
              <th className="w-24 px-2 py-2 font-medium">Estado</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const range = parseRange(r.ref_text);
              const s = labStatus(parseLabNumber(r.value), range.low, range.high);
              return (
                <Fragment key={r.key}>
                <tr className="border-t border-sand-100 align-top">
                  <td className="py-1.5 pl-4 pr-2">
                    {confirmed ? r.biomarker : <Input value={r.biomarker} onChange={(e) => update(r.key, { biomarker: e.target.value })} className="h-7" aria-label="Biomarcador" />}
                    {r.edited && !confirmed && <span className="mt-0.5 block text-[10px] text-info-700">Corregido a mano</span>}
                  </td>
                  <td className="px-2 py-1.5">
                    {confirmed ? <span className="tabular">{r.value}</span> : <Input value={r.value} onChange={(e) => update(r.key, { value: e.target.value })} className="tabular h-7" aria-label={`Resultado de ${r.biomarker}`} />}
                  </td>
                  <td className="px-2 py-1.5">{confirmed ? r.unit : <Input value={r.unit} onChange={(e) => update(r.key, { unit: e.target.value })} className="h-7" aria-label="Unidad" />}</td>
                  <td className="px-2 py-1.5">
                    {confirmed ? <span className="tabular">{r.ref_text || "—"}</span> : <Input value={r.ref_text} onChange={(e) => update(r.key, { ref_text: e.target.value })} className="tabular h-7" aria-label="Rango" placeholder="p. ej. 70 - 100" />}
                  </td>
                  <td className="px-2 py-2">
                    <Badge tone={TONE[s]}>{LAB_STATUS_LABEL[s]}</Badge>
                  </td>
                  <td className="pr-3 pt-2 text-right">
                    {!confirmed && (
                      <button
                        type="button"
                        onClick={() => {
                          setRows((rs) => rs.filter((x) => x.key !== r.key));
                          setDirty(true);
                        }}
                        className="rounded p-1 text-ink-faint hover:bg-danger-50 hover:text-danger-600"
                        aria-label={`Quitar ${r.biomarker}`}
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
                {r.ai_comment && (
                  <tr>
                    <td colSpan={6} className="px-4 pb-2.5 pt-0">
                      <p className="flex gap-1.5 rounded-md bg-info-50/60 px-2.5 py-1.5 text-xs leading-relaxed text-info-700">
                        <Sparkles className="mt-0.5 size-3 shrink-0" aria-label="Interpretación IA" />
                        <span>
                          <span className="font-medium">Interpretación IA:</span> {r.ai_comment}
                        </span>
                      </p>
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-ink-muted">
                  Sin resultados todavía. Extráelos con IA o añádelos a mano.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {!confirmed && (
          <div className="border-t border-sand-200 px-4 py-2">
            <button
              type="button"
              onClick={() => {
                setRows((rs) => [...rs, { key: crypto.randomUUID(), biomarker: "", value: "", unit: "", ref_text: "", ai_comment: "", source_page: null, edited: true }]);
                setDirty(true);
              }}
              className="flex items-center gap-1.5 py-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <Plus className="size-3.5" /> Añadir resultado manualmente
            </button>
          </div>
        )}
      </div>
      <p className="text-[11px] text-ink-faint">
        Columnas «Resultado», «Unidad» y «Rango»: datos extraídos del documento (verificables). «Estado»: calculado por la aplicación con el rango del
        laboratorio. «Interpretación IA» (en azul, debajo de cada valor): orientativa, no diagnóstica.
      </p>

      {interpretation && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-[var(--radius-card)] border border-info-700/15 bg-info-50/50 p-4">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-info-700">
              <Sparkles className="size-3.5" /> Interpretación (IA)
            </h3>
            <p className="text-[13px] leading-relaxed text-ink-soft">{interpretation.resumen}</p>
          </section>
          <section className="rounded-[var(--radius-card)] border border-warning-700/15 bg-warning-50/50 p-4">
            <h3 className="mb-1.5 text-[13px] font-semibold text-warning-700">Posibles actuaciones a valorar por el profesional</h3>
            <ul className="list-disc pl-5 text-[13px] leading-relaxed text-ink-soft">
              {interpretation.a_valorar.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
          <Alert tone="info" className="sm:col-span-2">
            La IA no diagnostica ni sustituye tu criterio. Cualquier hallazgo que requiera valoración médica debe derivarse.
          </Alert>
        </div>
      )}
    </div>
  );
}
