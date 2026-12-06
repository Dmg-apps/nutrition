"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { savePreferences, setMyConsent, updateMyContact } from "@/app/actions/portal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, Input, Textarea } from "@/components/ui/form";
import { useFormAction } from "@/hooks/use-form-action";
import { ALLERGEN_OPTIONS, INTOLERANCE_OPTIONS } from "@/lib/patients/constants";
import type { ActionState } from "@/lib/validation";
import { MEAL_LABEL } from "@/lib/nutrition/schedule";
import type { FixedMealRequest } from "@/lib/diet/fixed-meals";

const REQUEST_SLOTS = ["desayuno", "media_manana", "comida", "merienda", "cena"] as const;

function useToast(state: ActionState) {
  useEffect(() => {
    if (state.message) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
}

export function ContactForm({ fullName, email, phone }: { fullName: string; email: string | null; phone: string | null }) {
  const [state, onSubmit, pending] = useFormAction(updateMyContact);
  useToast(state);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Nombre" htmlFor="p_name" error={e.full_name}>
        <Input id="p_name" name="full_name" defaultValue={fullName} autoComplete="name" />
      </Field>
      <Field label="Teléfono" htmlFor="p_phone" error={e.phone}>
        <Input id="p_phone" name="phone" type="tel" defaultValue={phone ?? ""} autoComplete="tel" />
      </Field>
      <Field label="Correo electrónico" htmlFor="p_email" hint="Para cambiarlo, pídeselo a tu nutricionista." className="sm:col-span-2">
        <Input id="p_email" value={email ?? ""} disabled readOnly />
      </Field>
      <div className="flex items-center justify-between gap-2 sm:col-span-2">
        <Link href="/cuenta/contrasena" className="text-[13px] text-ink-muted hover:text-ink">
          Cambiar contraseña
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

export interface DietData {
  allergies: string[];
  intolerances: string[];
  allergies_other: string | null;
  dislikes: string[];
  fixed_meals: FixedMealRequest[];
}

type Mode = "ver" | "anadir" | "editar";

const norm = (v: string) => v.trim().toLowerCase();

/** Cada elemento con su estado: aceptado en la ficha, añadido en revisión o pedido quitar en revisión. */
function withStatus(recorded: string[], requested: string[] | null) {
  if (!requested) return recorded.map((v) => ({ v, st: "ok" as const }));
  const r = new Set(recorded.map(norm));
  const q = new Set(requested.map(norm));
  return [
    ...recorded.map((v) => ({ v, st: q.has(norm(v)) ? ("ok" as const) : ("quitar" as const) })),
    ...requested.filter((v) => !r.has(norm(v))).map((v) => ({ v, st: "nuevo" as const })),
  ];
}

function StatusList({ items, empty, danger }: { items: Array<{ v: string; st: "ok" | "nuevo" | "quitar" }>; empty: string; danger?: boolean }) {
  if (!items.length) return <span className="text-ink-faint">{empty}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map(({ v, st }) => (
        <Badge key={`${st}-${v}`} tone={st === "ok" ? (danger ? "danger" : "neutral") : "warning"}>
          <span className={st === "quitar" ? "line-through" : undefined}>{v}</span>
          {st !== "ok" && <span className="font-normal"> · {st === "quitar" ? "pides quitarlo, en revisión" : "en revisión"}</span>}
        </Badge>
      ))}
    </span>
  );
}

export function MyDiet({
  dietLabel,
  recorded,
  requested,
  likes,
  sentAt,
}: {
  dietLabel: string;
  /** Lo aceptado por el nutricionista (ficha). */
  recorded: DietData;
  /** Lo enviado y aún sin revisar, o null si no hay nada pendiente. */
  requested: DietData | null;
  likes: string[];
  sentAt: string | null;
}) {
  const [mode, setMode] = useState<Mode>("ver");
  const allergyLabel = (v: string) => ALLERGEN_OPTIONS.find((o) => o.value === v)?.label ?? v;
  const intolLabel = (v: string) => `${INTOLERANCE_OPTIONS.find((o) => o.value === v)?.label ?? v} (intolerancia)`;
  const other = (d: DietData) => (d.allergies_other ? d.allergies_other.split(/,\s*/).filter(Boolean) : []);
  const fixedText = (d: DietData) => d.fixed_meals.map((m) => `${MEAL_LABEL[m.slot]}: ${m.description}`);
  // Lo vigente para editar o añadir: lo que está en revisión, o la ficha si no hay nada pendiente.
  const current = requested ?? recorded;

  return (
    <div className="grid gap-4">
      {requested && (
        <p className="rounded-lg border border-warning-700/25 bg-warning-50/60 px-3 py-2 text-[13px] text-warning-700">
          Tienes cambios <strong>en revisión</strong>{sentAt ? ` (enviados el ${new Date(sentAt).toLocaleDateString("es-ES", { day: "numeric", month: "long" })})` : ""}. Tu
          nutricionista los revisará antes de pasarlos a tu ficha.
        </p>
      )}

      {mode === "ver" ? (
        <>
          <dl className="grid gap-3 text-[13px] sm:grid-cols-[180px_1fr]">
            <dt className="text-xs text-ink-muted">Tipo de alimentación</dt>
            <dd>{dietLabel}</dd>
            <dt className="text-xs text-ink-muted">Alergias</dt>
            <dd>
              <StatusList
                danger
                empty="Ninguna"
                items={[
                  ...withStatus(recorded.allergies.map(allergyLabel), requested ? requested.allergies.map(allergyLabel) : null),
                  ...withStatus(other(recorded), requested ? other(requested) : null),
                ]}
              />
            </dd>
            <dt className="text-xs text-ink-muted">Intolerancias</dt>
            <dd>
              <StatusList danger empty="Ninguna" items={withStatus(recorded.intolerances.map(intolLabel), requested ? requested.intolerances.map(intolLabel) : null)} />
            </dd>
            <dt className="text-xs text-ink-muted">No te gusta o no comes</dt>
            <dd>
              <StatusList empty="Nada" items={withStatus(recorded.dislikes, requested ? requested.dislikes : null)} />
            </dd>
            <dt className="text-xs text-ink-muted">Comidas fijas</dt>
            <dd>
              <StatusList empty="Ninguna" items={withStatus(fixedText(recorded), requested ? fixedText(requested) : null)} />
            </dd>
            <dt className="text-xs text-ink-muted">Te gusta</dt>
            <dd>{likes.length ? likes.join(", ") : <span className="text-ink-faint">Nada indicado</span>}</dd>
          </dl>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setMode("editar")}>
              Editar
            </Button>
            <Button onClick={() => setMode("anadir")}>Añadir</Button>
          </div>
        </>
      ) : (
        <DietForm mode={mode} current={current} likes={likes} onDone={() => setMode("ver")} />
      )}
    </div>
  );
}

function DietForm({ mode, current, likes, onDone }: { mode: "anadir" | "editar"; current: DietData; likes: string[]; onDone: () => void }) {
  const [state, onSubmit, pending] = useFormAction(savePreferences);
  useToast(state);
  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);
  const add = mode === "anadir";
  const allergyOpts = add ? ALLERGEN_OPTIONS.filter((a) => !current.allergies.includes(a.value)) : ALLERGEN_OPTIONS;
  const intolOpts = add ? INTOLERANCE_OPTIONS.filter((a) => !current.intolerances.includes(a.value)) : INTOLERANCE_OPTIONS;
  const slots = add ? REQUEST_SLOTS.filter((s) => !current.fixed_meals.some((m) => m.slot === s)) : REQUEST_SLOTS;
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <input type="hidden" name="mode" value={add ? "add" : "edit"} />
      <p className="text-[13px] text-ink-muted">
        {add
          ? "Indica solo lo nuevo. Se sumará a lo que ya consta y tu nutricionista lo revisará."
          : "Cambia o quita lo que no sea correcto. Tu nutricionista revisará los cambios antes de pasarlos a tu ficha."}
      </p>
      {allergyOpts.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">{add ? "Añadir alergias" : "Alergias"}</p>
          <div className="flex flex-wrap gap-1.5">
            {allergyOpts.map((a) => (
              <CheckboxPill key={a.value} name="allergies" value={a.value} label={a.label} defaultChecked={!add && current.allergies.includes(a.value)} />
            ))}
          </div>
        </div>
      )}
      {intolOpts.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-ink-soft">{add ? "Añadir intolerancias" : "Intolerancias"}</p>
          <div className="flex flex-wrap gap-1.5">
            {intolOpts.map((a) => (
              <CheckboxPill key={a.value} name="intolerances" value={a.value} label={a.label} defaultChecked={!add && current.intolerances.includes(a.value)} />
            ))}
          </div>
        </div>
      )}
      <Field label={add ? "Otras alergias o intolerancias nuevas" : "Otras alergias o intolerancias"} htmlFor="pf_other" hint={add ? "Separadas por comas, p. ej. kiwi, melocotón." : undefined}>
        <Input id="pf_other" name="allergies_other" defaultValue={add ? "" : (current.allergies_other ?? "")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={add ? "Más alimentos que te gustan" : "Alimentos que te gustan"} htmlFor="pf_likes" hint="Separados por comas. Los tendremos en cuenta en tus menús.">
          <Textarea id="pf_likes" name="likes" defaultValue={add ? "" : likes.join(", ")} className="min-h-20" placeholder="p. ej. salmón, avena, aguacate" />
        </Field>
        <Field label={add ? "Más alimentos que no te gustan o no comes" : "Alimentos que no te gustan o no comes"} htmlFor="pf_dislikes" hint="Por gusto, motivos religiosos o culturales.">
          <Textarea id="pf_dislikes" name="dislikes" defaultValue={add ? "" : current.dislikes.join(", ")} className="min-h-20" placeholder="p. ej. coliflor, hígado" />
        </Field>
      </div>
      {slots.length > 0 && (
        <fieldset className="grid gap-3">
          <legend className="mb-1 text-xs font-medium text-ink-soft">
            ¿Hay alguna comida que quieras hacer siempre?
            <span className="block font-normal text-ink-faint">Opcional. Por ejemplo, si siempre desayunas café con leche y tostadas, tu nutricionista lo incluirá así en tus menús.</span>
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {slots.map((slot) => (
              <Field key={slot} label={MEAL_LABEL[slot]} htmlFor={`pf_fixed_${slot}`}>
                <Input
                  id={`pf_fixed_${slot}`}
                  name={`fixed_${slot}`}
                  maxLength={300}
                  defaultValue={add ? "" : (current.fixed_meals.find((m) => m.slot === slot)?.description ?? "")}
                  placeholder={slot === "desayuno" ? "p. ej. café con leche y tostadas con tomate" : ""}
                />
              </Field>
            ))}
          </div>
        </fieldset>
      )}
      <Field label="Comentario para tu nutricionista (opcional)" htmlFor="pf_notes" hint="Por ejemplo, por qué algo de tu ficha no es correcto.">
        <Textarea id="pf_notes" name="notes" className="min-h-16" />
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Enviando…" : "Enviar a mi nutricionista"}
        </Button>
      </div>
    </form>
  );
}

export interface ConsentState {
  type: string;
  label: string;
  description: string;
  granted: boolean | null;
  recordedAt: string | null;
}

export function ConsentsPanel({ consents }: { consents: ConsentState[] }) {
  return (
    <ul className="divide-y divide-sand-200">
      {consents.map((c) => (
        <ConsentRow key={c.type} consent={c} />
      ))}
    </ul>
  );
}

function ConsentRow({ consent }: { consent: ConsentState }) {
  const [value, setValue] = useState<boolean | null>(consent.granted);
  const [when, setWhen] = useState(consent.recordedAt);
  const [pending, start] = useTransition();
  const save = async (v: boolean) => {
    const r = await setMyConsent(consent.type, v);
    (r.ok ? toast.success : toast.error)(r.message);
    if (r.ok) {
      setValue(v);
      setWhen(new Date().toISOString());
    }
  };
  const status =
    value === null
      ? "Pendiente"
      : `${value ? "Otorgado" : "Retirado"} el ${new Date(when!).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}`;
  return (
    <li className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start">
      <div className="flex-1 text-[13px] leading-snug">
        <p className="flex items-center gap-2 font-medium text-ink">
          {consent.label}
          <Badge tone={value === null ? "warning" : value ? "sage" : "neutral"}>{value === null ? "Pendiente" : value ? "Otorgado" : "Retirado"}</Badge>
        </p>
        <p className="mt-0.5 text-xs text-ink-muted">{consent.description}</p>
        <p className="mt-1 text-[11px] text-ink-faint">{status}</p>
      </div>
      {value ? (
        consent.type === "tratamiento_datos" ? (
          <ConfirmDialog
            title="Retirar el consentimiento de tratamiento de datos"
            description="Sin este consentimiento tu nutricionista no puede seguir gestionando tu seguimiento ni tu ficha clínica. Podrás volver a darlo cuando quieras."
            confirmLabel="Retirar consentimiento"
            onConfirm={() => save(false)}
            trigger={
              <Button size="sm" variant="outline">
                Retirar
              </Button>
            }
          />
        ) : (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => start(() => save(false))}>
            Retirar
          </Button>
        )
      ) : (
        <Button size="sm" disabled={pending} onClick={() => start(() => save(true))}>
          Dar consentimiento
        </Button>
      )}
    </li>
  );
}
