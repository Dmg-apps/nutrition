"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { updateMyName } from "@/app/actions/clinic";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useFormAction } from "@/hooks/use-form-action";

export function NameForm({ fullName, email }: { fullName: string; email: string | null }) {
  const [state, onSubmit, pending] = useFormAction(updateMyName);
  useEffect(() => {
    if (state.message) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Tu nombre" htmlFor="me_name" error={state.fieldErrors?.full_name}>
        <Input id="me_name" name="full_name" defaultValue={fullName} autoComplete="name" />
      </Field>
      <Field label="Correo de acceso" htmlFor="me_email">
        <Input id="me_email" value={email ?? ""} disabled readOnly />
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
