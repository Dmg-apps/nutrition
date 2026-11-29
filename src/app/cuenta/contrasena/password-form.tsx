"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { updatePassword } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";

export function PasswordForm() {
  const [state, action, pending] = useFormAction(updatePassword);
  return (
    <form onSubmit={action} className="grid gap-4" noValidate>
      {state.message && <Alert tone="danger">{state.message}</Alert>}
      <Field
        label="Nueva contraseña"
        htmlFor="password"
        error={state.fieldErrors?.password}
        hint="Mínimo 10 caracteres, con mayúscula, minúscula y número."
      >
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Repite la contraseña" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
