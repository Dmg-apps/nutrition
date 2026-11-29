"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/client";

/**
 * Recibe los enlaces de invitación de la plantilla por defecto de Supabase,
 * que traen la sesión en el fragmento de la URL (#access_token=…). El
 * fragmento nunca llega al servidor, por eso se procesa aquí.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    // Limpia los tokens de la barra de direcciones y del historial.
    window.history.replaceState(null, "", window.location.pathname);
    async function activate() {
      if (!accessToken || !refreshToken) throw new Error("missing tokens");
      const { error } = await createClient().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (error) throw error;
      router.replace("/cuenta/contrasena");
    }
    activate().catch(() => setFailed(true));
  }, [router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo />
      {failed ? (
        <p className="text-sm text-danger-600">
          El enlace no es válido o ha caducado. Pide a tu nutricionista una nueva invitación.
        </p>
      ) : (
        <p className="text-sm text-ink-muted" aria-live="polite">
          Activando tu cuenta…
        </p>
      )}
    </main>
  );
}
