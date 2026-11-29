"use client";

import { useFormAction } from "@/hooks/use-form-action";
import Link from "next/link";
import { requestPasswordReset } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";

export default function RecoverPage() {
  const [state, action, pending] = useFormAction(requestPasswordReset);
  return (
    <>
      <h1 className="text-xl font-semibold tracking-[-0.015em]">Recuperar contraseña</h1>
      <p className="mb-7 mt-1 text-[13px] text-ink-muted">Te enviaremos un enlace para crear una nueva contraseña.</p>
      <form onSubmit={action} className="grid gap-4" noValidate>
        {state.message && <Alert tone={state.ok ? "success" : "danger"}>{state.message}</Alert>}
        <Field label="Correo electrónico" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Button type="submit" size="lg" disabled={pending} className="mt-1">
          {pending ? "Enviando…" : "Enviar enlace"}
        </Button>
        <Link href="/login" className="text-center text-[13px] text-ink-muted hover:text-ink">
          Volver a iniciar sesión
        </Link>
      </form>
    </>
  );
}
