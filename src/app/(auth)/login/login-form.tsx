"use client";

import { useFormAction } from "@/hooks/use-form-action";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useFormAction(signIn);
  return (
    <form onSubmit={action} className="grid gap-3.5" noValidate>
      {notice && <Alert tone="warning">{notice}</Alert>}
      {state.message && <Alert tone="danger">{state.message}</Alert>}
      <Field label="Correo electrónico" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state.fieldErrors?.email} />
      </Field>
      <Field label="Contraseña" htmlFor="password" error={state.fieldErrors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={!!state.fieldErrors?.password}
        />
      </Field>
      <Button type="submit" size="lg" disabled={pending} className="mt-1">
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <Link href="/recuperar" className="text-center text-[13px] text-ink-muted hover:text-ink">
        ¿Has olvidado tu contraseña?
      </Link>
    </form>
  );
}
