"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { reviewPatientPreferences } from "@/app/actions/patients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ALLERGEN_OPTIONS, INTOLERANCE_OPTIONS, labelOf } from "@/lib/patients/constants";
import { formatDate } from "@/lib/utils";
import { parseFixedMealRequests, sortBySlot } from "@/lib/diet/fixed-meals";
import { MEAL_LABEL } from "@/lib/nutrition/schedule";

export interface DeclaredPreferences {
  allergies: string[];
  intolerances: string[];
  allergies_other: string | null;
  likes: string[];
  dislikes: string[];
  notes: string | null;
  fixed_meals?: unknown;
  updated_at: string;
  reviewed_at: string | null;
}

export interface RecordedDiet {
  allergies: string[];
  intolerances: string[];
  allergies_other: string | null;
  aversions: string[];
}

const norm = (s: string) => s.trim().toLowerCase();

function diff(recorded: string[], proposed: string[]) {
  const r = new Set(recorded.map(norm));
  const p = new Set(proposed.map(norm));
  return {
    added: proposed.filter((x) => !r.has(norm(x))),
    removed: recorded.filter((x) => !p.has(norm(x))),
  };
}

function DiffRow({ label, added, removed, format }: { label: string; added: string[]; removed: string[]; format?: (v: string) => string }) {
  const f = format ?? ((v: string) => v);
  if (!added.length && !removed.length) return null;
  return (
    <div className="grid gap-1 sm:grid-cols-[150px_1fr]">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="flex flex-wrap gap-1">
        {added.map((a) => (
          <Badge key={`+${a}`} tone="sage">
            + {f(a)}
          </Badge>
        ))}
        {removed.map((r) => (
          <Badge key={`-${r}`} tone="danger">
            − {f(r)}
          </Badge>
        ))}
      </dd>
    </div>
  );
}

export function PreferencesReview({ patientId, prefs, recorded }: { patientId: string; prefs: DeclaredPreferences; recorded: RecordedDiet }) {
  const [pending, start] = useTransition();
  const pendingReview = !prefs.reviewed_at || prefs.reviewed_at < prefs.updated_at;
  const allergies = diff(recorded.allergies, prefs.allergies);
  const intolerances = diff(recorded.intolerances, prefs.intolerances);
  const aversions = diff(recorded.aversions, prefs.dislikes);
  const otherChanged = norm(recorded.allergies_other ?? "") !== norm(prefs.allergies_other ?? "");
  const hasChanges = allergies.added.length + allergies.removed.length + intolerances.added.length + intolerances.removed.length + aversions.added.length + aversions.removed.length > 0 || otherChanged;
  const removesAllergy = allergies.removed.length + intolerances.removed.length > 0;
  const fixedRequests = sortBySlot(parseFixedMealRequests(prefs.fixed_meals));

  const run = (apply: boolean) =>
    start(async () => {
      const r = await reviewPatientPreferences(patientId, apply);
      (r.ok ? toast.success : toast.error)(r.message);
    });

  return (
    <section className={`rounded-[var(--radius-card)] border p-4 ${pendingReview ? "border-warning-700/25 bg-warning-50/50" : "border-sand-200 bg-white"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-[13px] font-semibold">Solicitud del paciente: alimentación</h2>
          {pendingReview ? <Badge tone="warning">Pendiente de revisar</Badge> : <Badge tone="sage">Revisada</Badge>}
          <span className="text-[11px] text-ink-faint">Enviada {formatDate(prefs.updated_at)}</span>
        </div>
        {pendingReview && (
          <div className="flex flex-wrap gap-2">
            {hasChanges ? (
              <>
                <Button size="sm" variant="outline" disabled={pending} onClick={() => run(false)}>
                  Mantener la ficha
                </Button>
                <Button size="sm" disabled={pending} onClick={() => run(true)}>
                  Aplicar cambios a la ficha
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(false)}>
                Marcar como revisada
              </Button>
            )}
          </div>
        )}
      </div>

      {pendingReview && hasChanges ? (
        <dl className="grid gap-2 text-[13px]">
          <DiffRow label="Alergias" {...allergies} format={(v) => labelOf(ALLERGEN_OPTIONS, v)} />
          <DiffRow label="Intolerancias" {...intolerances} format={(v) => labelOf(INTOLERANCE_OPTIONS, v)} />
          {otherChanged && (
            <div className="grid gap-1 sm:grid-cols-[150px_1fr]">
              <dt className="text-xs text-ink-muted">Otras alergias</dt>
              <dd className="text-[13px]">
                {recorded.allergies_other ? <span className="text-ink-muted line-through">{recorded.allergies_other}</span> : null}{" "}
                {prefs.allergies_other ?? <span className="text-ink-faint">(vacío)</span>}
              </dd>
            </div>
          )}
          <DiffRow label="No le gusta / no come" {...aversions} />
        </dl>
      ) : (
        <p className="text-[13px] text-ink-muted">
          {!pendingReview
            ? "Lo que consta en la ficha coincide con lo revisado."
            : fixedRequests.length
              ? "No pide cambios en alergias ni aversiones. Pide una comida fija: créala con sus alimentos y cantidades y la solicitud se dará por revisada sola."
              : "No pide cambios en alergias ni aversiones. Márcala como revisada."}
        </p>
      )}

      <dl className="mt-3 grid gap-1 text-[13px] sm:grid-cols-[150px_1fr]">
        <dt className="text-xs text-ink-muted">Le gusta</dt>
        <dd>{prefs.likes.length ? prefs.likes.join(", ") : <span className="text-ink-faint">—</span>}</dd>
      </dl>
      {fixedRequests.length > 0 && (
        <dl className="mt-1 grid gap-1 text-[13px] sm:grid-cols-[150px_1fr]">
          <dt className="text-xs text-ink-muted">Comida fija que pide</dt>
          <dd className="grid gap-1.5">
            {fixedRequests.map((r) => (
              <span key={r.slot} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <span className="text-ink-muted">{MEAL_LABEL[r.slot]}:</span> {r.description}
                </span>
                <Button size="sm" asChild>
                  <a href={`/pacientes/${patientId}?tab=resumen&crear=${r.slot}#comidas-fijas`}>Crear comida fija</a>
                </Button>
              </span>
            ))}
            <span className="text-[11px] text-ink-faint">Añade los alimentos y las cantidades y pulsa «Guardar comidas fijas».</span>
          </dd>
        </dl>
      )}
      {prefs.notes && <p className="mt-2 text-xs text-ink-soft">Comentario del paciente: {prefs.notes}</p>}
      {pendingReview && removesAllergy && (
        <p className="mt-3 text-[11px] font-medium text-danger-600">
          El paciente pide retirar alguna alergia o intolerancia. Compruébalo clínicamente antes de aplicar. Mientras no lo apliques, el generador de dietas las seguirá
          excluyendo.
        </p>
      )}
      <p className="mt-2 text-[11px] text-ink-faint">Los «me gusta» los usa el generador de dietas aunque no apliques cambios.</p>
    </section>
  );
}
