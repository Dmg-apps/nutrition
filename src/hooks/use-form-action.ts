"use client";

import { useActionState, useTransition, type FormEvent } from "react";
import { initialActionState, type ActionState } from "@/lib/validation";

/**
 * Como `useActionState`, pero SIN el reseteo automático del formulario que
 * React 19 aplica al usar `<form action>`. Así, si la validación falla, el
 * usuario no pierde lo que ha escrito. Uso: `<form onSubmit={onSubmit}>`.
 */
export function useFormAction<S extends ActionState = ActionState>(action: (prev: S, formData: FormData) => Promise<S>) {
  const [state, dispatch, actionPending] = useActionState<S, FormData>(action, initialActionState as Awaited<S>);
  const [transitionPending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return [state, onSubmit, actionPending || transitionPending] as const;
}
