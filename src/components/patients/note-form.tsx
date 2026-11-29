"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/misc";
import { todayIso } from "@/lib/utils";
import type { ActionState } from "@/lib/validation";

export function NoteForm({ action }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [state, formAction, pending] = useFormAction(action);
  const ref = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok && state.message) {
      toast.success(state.message);
      ref.current?.reset();
    }
  }, [state]);
  return (
    <form ref={ref} onSubmit={formAction} className="grid gap-4" noValidate>
      {state.message && !state.ok && <Alert tone="danger">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <Field label="Fecha" htmlFor="n_date" error={e.note_date}>
          <Input id="n_date" name="note_date" type="date" defaultValue={todayIso()} />
        </Field>
        <Field label="Título (opcional)" htmlFor="n_title" error={e.title}>
          <Input id="n_title" name="title" placeholder="p. ej. Primera consulta" />
        </Field>
      </div>
      <Field label="Nota" htmlFor="n_content" error={e.content} hint="Solo visible para ti. El paciente nunca ve las notas internas.">
        <Textarea id="n_content" name="content" className="min-h-32" aria-invalid={!!e.content} />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar nota"}
        </Button>
      </div>
    </form>
  );
}
