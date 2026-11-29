"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { reviewPatientPreferences } from "@/app/actions/patients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ALLERGEN_OPTIONS, INTOLERANCE_OPTIONS, labelOf } from "@/lib/patients/constants";
import { formatDate } from "@/lib/utils";

export interface DeclaredPreferences {
  allergies: string[];
  intolerances: string[];
  allergies_other: string | null;
  likes: string[];
  dislikes: string[];
  notes: string | null;
  updated_at: string;
  reviewed_at: string | null;
}

export function PreferencesReview({ patientId, prefs }: { patientId: string; prefs: DeclaredPreferences }) {
  const [pending, start] = useTransition();
  const pendingReview = !prefs.reviewed_at || prefs.reviewed_at < prefs.updated_at;
  const run = (merge: boolean) =>
    start(async () => {
      const r = await reviewPatientPreferences(patientId, merge);
      (r.ok ? toast.success : toast.error)(r.message);
    });
  const allergyLabels = [
    ...prefs.allergies.map((a) => labelOf(ALLERGEN_OPTIONS, a)),
    ...prefs.intolerances.map((i) => `${labelOf(INTOLERANCE_OPTIONS, i)} (intol.)`),
    prefs.allergies_other,
  ].filter(Boolean);

  return (
    <section className={`rounded-[var(--radius-card)] border p-4 ${pendingReview ? "border-warning-700/25 bg-warning-50/50" : "border-sand-200 bg-white"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-semibold">Lo que indica el paciente</h2>
          {pendingReview ? <Badge tone="warning">Pendiente de revisar</Badge> : <Badge tone="sage">Revisado</Badge>}
          <span className="text-[11px] text-ink-faint">Actualizado {formatDate(prefs.updated_at)}</span>
        </div>
        {pendingReview && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(false)}>
              Marcar como revisado
            </Button>
            <Button size="sm" disabled={pending} onClick={() => run(true)}>
              Incorporar a la ficha
            </Button>
          </div>
        )}
      </div>
      <dl className="grid gap-2 text-[13px] sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-muted">Alergias / intolerancias</dt>
          <dd className="mt-0.5">{allergyLabels.length ? allergyLabels.join(", ") : <span className="text-ink-faint">Ninguna</span>}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Le gusta</dt>
          <dd className="mt-0.5">{prefs.likes.length ? prefs.likes.join(", ") : <span className="text-ink-faint">—</span>}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">No le gusta</dt>
          <dd className="mt-0.5">{prefs.dislikes.length ? prefs.dislikes.join(", ") : <span className="text-ink-faint">—</span>}</dd>
        </div>
      </dl>
      {prefs.notes && <p className="mt-2 text-xs text-ink-soft">Comentario: {prefs.notes}</p>}
      <p className="mt-3 text-[11px] text-ink-faint">
        «Incorporar» añade sus alergias e intolerancias a la ficha y sus «no me gusta» a las aversiones. Los «me gusta» los usará el generador de
        dietas. Por seguridad, el generador excluye sus alergias declaradas aunque aún no estén revisadas.
      </p>
    </section>
  );
}
