"use client";

import { FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CheckboxPill } from "@/components/ui/form";
import type { EvolutionPdfData, PlanPdfData, PlanSections } from "./types";

function slug(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

async function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Genera el PDF del plan en el navegador (sin enviar datos a ningún servidor externo). */
export function PlanPdfButton({ data, compact = false }: { data: PlanPdfData; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<PlanSections>({ menu: true, recomendaciones: true, compra: true });

  async function generate() {
    if (!sections.menu && !sections.recomendaciones && !sections.compra) return toast.error("Elige al menos una sección.");
    setBusy(true);
    try {
      const [{ pdf }, { PlanDocument }] = await Promise.all([import("@react-pdf/renderer"), import("./plan-document")]);
      const blob = await pdf(<PlanDocument data={data} sections={sections} />).toBlob();
      const kind = sections.menu ? "plan" : sections.compra && !sections.recomendaciones ? "lista-compra" : "recomendaciones";
      await download(blob, `${kind}-${slug(data.patientName)}-${data.createdAt.slice(0, 10)}.pdf`);
      setOpen(false);
    } catch {
      toast.error("No se pudo generar el PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" size={compact ? "sm" : "md"} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <FileDown /> PDF
      </Button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-72 rounded-lg border border-sand-200 bg-white p-3 shadow-[var(--shadow-pop)]">
          <p className="mb-2 text-xs font-medium text-ink-soft">Incluir en el documento</p>
          <div className="flex flex-wrap gap-1.5">
            <CheckboxPill name="pdf_menu" value="1" label="Menú" checked={sections.menu} onChange={(v) => setSections((x) => ({ ...x, menu: v }))} />
            <CheckboxPill name="pdf_recs" value="1" label="Recomendaciones" checked={sections.recomendaciones} onChange={(v) => setSections((x) => ({ ...x, recomendaciones: v }))} />
            <CheckboxPill name="pdf_compra" value="1" label="Lista de la compra" checked={sections.compra} onChange={(v) => setSections((x) => ({ ...x, compra: v }))} />
          </div>
          <Button className="mt-3 w-full" size="sm" onClick={generate} disabled={busy}>
            {busy ? "Generando…" : "Descargar PDF"}
          </Button>
          <p className="mt-2 text-[11px] text-ink-faint">Para imprimir, abre el PDF descargado y usa «Imprimir».</p>
        </div>
      )}
    </div>
  );
}

export function EvolutionPdfButton({ data }: { data: EvolutionPdfData }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const [{ pdf }, { EvolutionDocument }] = await Promise.all([import("@react-pdf/renderer"), import("./evolution-document")]);
          const blob = await pdf(<EvolutionDocument data={data} />).toBlob();
          await download(blob, `evolucion-${slug(data.patientName)}-${data.createdAt.slice(0, 10)}.pdf`);
        } catch {
          toast.error("No se pudo generar el PDF.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <FileDown /> {busy ? "Generando…" : "Informe de evolución (PDF)"}
    </Button>
  );
}
