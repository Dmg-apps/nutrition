import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/validation";

const ALLOWED_TYPES: EmailOtpType[] = ["invite", "recovery", "email", "signup", "email_change"];

/**
 * Verifica enlaces de correo. Admite los dos formatos de Supabase:
 *  - `token_hash` + `type` (plantillas propias de supabase/templates)
 *  - `code` (flujo PKCE, p. ej. recuperación con la plantilla por defecto)
 * Los enlaces de invitación con plantilla por defecto llegan con los tokens
 * en el fragmento (#) y los procesa /auth/callback en el navegador.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/");
  const supabase = await createClient();

  if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const destination = type === "invite" || type === "recovery" ? "/cuenta/contrasena" : next;
      return NextResponse.redirect(new URL(destination, request.url));
    }
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.redirect(new URL("/login?aviso=enlace_invalido", request.url));
}
