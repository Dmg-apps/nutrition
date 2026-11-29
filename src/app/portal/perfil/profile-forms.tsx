"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { savePreferences, setCommunicationsConsent, updateMyContact } from "@/app/actions/portal";
import { Button } from "@/components/ui/button";
import { CheckboxPill, Field, Input, Textarea } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { useFormAction } from "@/hooks/use-form-action";
import { ALLERGEN_OPTIONS, INTOLERANCE_OPTIONS } from "@/lib/patients/constants";
import type { ActionState } from "@/lib/validation";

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
  initial: { allergies: string[]; intolerances: string[]; allergies_other: string | null; likes: string[]; dislikes: string[]; notes: string | null } | null;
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

export function CommunicationsToggle({ granted }: { granted: boolean }) {
  const [value, setValue] = useState(granted);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-start gap-3">
      <Switch
        id="comms"
        checked={value}
        onCheckedChange={(v) => {
          if (pending) return;
          setValue(v);
          start(async () => {
            const r = await setCommunicationsConsent(v);
            (r.ok ? toast.success : toast.error)(r.message);
            if (!r.ok) setValue(!v);
          });
        }}
      />
      <label htmlFor="comms" className="text-[13px] leading-snug text-ink-soft">
        Recibir recordatorios de mis citas por correo
        <span className="block text-[11px] text-ink-faint">Puedes cambiarlo cuando quieras. Queda registrado con fecha.</span>
      </label>
    </div>
  );
}
