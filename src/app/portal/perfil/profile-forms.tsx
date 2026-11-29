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

export function PreferencesForm({
  initial,
}: {
  initial: { allergies: string[]; intolerances: string[]; allergies_other: string | null; likes: string[]; dislikes: string[]; notes: string | null; fixed_meals: FixedMealRequest[] } | null;
}) {
  const [state, onSubmit, pending] = useFormAction(savePreferences);
  useToast(state);
  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <div>
        <p className="mb-2 text-xs font-medium text-ink-soft">Alergias</p>
        <div className="flex flex-wrap gap-1.5">
          {ALLERGEN_OPTIONS.map((a) => (
            <CheckboxPill key={a.value} name="allergies" value={a.value} label={a.label} defaultChecked={initial?.allergies.includes(a.value)} />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-ink-soft">Intolerancias</p>
        <div className="flex flex-wrap gap-1.5">
          {INTOLERANCE_OPTIONS.map((a) => (
            <CheckboxPill key={a.value} name="intolerances" value={a.value} label={a.label} defaultChecked={initial?.intolerances.includes(a.value)} />
          ))}
        </div>
      </div>
      <Field label="Otras alergias o intolerancias" htmlFor="pf_other">
        <Input id="pf_other" name="allergies_other" defaultValue={initial?.allergies_other ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Alimentos que te gustan" htmlFor="pf_likes" hint="Separados por comas. Los tendremos en cuenta en tus menús.">
          <Textarea id="pf_likes" name="likes" defaultValue={initial?.likes.join(", ") ?? ""} className="min-h-20" placeholder="p. ej. salmón, avena, aguacate" />
        </Field>
        <Field label="Alimentos que no te gustan o no comes" htmlFor="pf_dislikes" hint="Por gusto, motivos religiosos o culturales.">
          <Textarea id="pf_dislikes" name="dislikes" defaultValue={initial?.dislikes.join(", ") ?? ""} className="min-h-20" placeholder="p. ej. coliflor, hígado" />
        </Field>
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-xs font-medium text-ink-soft">
          ¿Hay alguna comida que quieras hacer siempre?
          <span className="block font-normal text-ink-faint">Opcional. Por ejemplo, si siempre desayunas café con leche y tostadas, tu nutricionista lo incluirá así en tus menús.</span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {REQUEST_SLOTS.map((slot) => (
            <Field key={slot} label={MEAL_LABEL[slot]} htmlFor={`pf_fixed_${slot}`}>
              <Input
                id={`pf_fixed_${slot}`}
                name={`fixed_${slot}`}
                maxLength={300}
                defaultValue={initial?.fixed_meals.find((m) => m.slot === slot)?.description ?? ""}
                placeholder={slot === "desayuno" ? "p. ej. café con leche y tostadas con tomate" : ""}
              />
            </Field>
          ))}
        </div>
      </fieldset>
      <Field label="Comentario para tu nutricionista (opcional)" htmlFor="pf_notes" hint="Por ejemplo, por qué algo de tu ficha no es correcto.">
        <Textarea id="pf_notes" name="notes" defaultValue={initial?.notes ?? ""} className="min-h-16" />
      </Field>
      <div className="flex justify-end">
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
