"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

/** Muestra un aviso una sola vez tras una redirección (p. ej. ?guardado=1). */
export function FlashToast({ message }: { message: string }) {
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast.success(message);
    const url = new URL(window.location.href);
    for (const k of ["creado", "guardado", "eliminado"]) url.searchParams.delete(k);
    window.history.replaceState(null, "", url);
  }, [message]);
  return null;
}
