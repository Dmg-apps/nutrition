"use client";

import Link from "next/link";
import { registerNutritionist } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { useFormAction } from "@/hooks/use-form-action";

export function RegisterForm() {
  const [state, onSubmit, pending] = useFormAction(registerNutritionist);
  const e = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-3.5" noValidate>
      {state.message && <Alert tone="danger">{state.message}</Alert>}
      <Field label="Nombre y apellidos" htmlFor="full_name" error={e.full_name}>
        <Input id="full_name" name="full_name" autoComplete="name" aria-invalid={!!e.full_name} />
      </Field>
      <Field label="Nombre de tu consulta" htmlFor="clinic_name" error={e.clinic_name} hint="Aparecerá en informes y documentos. Podrás cambiarlo.">
        <Input id="clinic_name" name="clinic_name" autoComplete="organization" aria-invalid={!!e.clinic_name} />
      </Field>
      <Field label="Correo electrónico" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="email" aria-invalid={!!e.email} />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={e.password} hint="Mínimo 10 caracteres, con mayúscula, minúscula y número.">
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} />
      </Field>
      <Field label="Repite la contraseña" htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={!!e.confirm} />
      </Field>
      <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
        <input type="checkbox" name="terms" className="mt-0.5 size-3.5 accent-[var(--color-sage-600)]" />
        <span>
          Confirmo que soy profesional sanitario de la nutrición y que trataré los datos de mis pacientes conforme al RGPD,
          como responsable del tratamiento.
        </span>
      </label>
      {e.terms && <p className="-mt-2 text-[11px] font-medium text-danger-600">{e.terms[0]}</p>}
      <Button type="submit" size="lg" disabled={pending} className="mt-1">
        {pending ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
      <Link href="/login" className="text-center text-[13px] text-ink-muted hover:text-ink">
        Ya tengo cuenta
      </Link>
    </form>
  );
}
