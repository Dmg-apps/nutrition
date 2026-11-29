"use client";

import { useActionState, useTransition, type FormEvent } from "react";
import { initialActionState, type ActionState } from "@/lib/validation";

/**
 * Como `useActionState`, pero SIN el reseteo automático del formulario que
 * React 19 aplica al usar `<form action>`. Así, si la validación falla, el
 * usuario no pierde lo que ha escrito. Uso: `<form onSubmit={onSubmit}>`.
 */
export function useFormAction(action: (prev: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, dispatch, actionPending] = useActionState(action, initialActionState);
  const [transitionPending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return [state, onSubmit, actionPending || transitionPending] as const;
}
