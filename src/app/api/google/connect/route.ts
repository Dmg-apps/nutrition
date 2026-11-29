import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { GOOGLE_SCOPES, googleConfig } from "@/lib/google/calendar";

/** Inicia la conexión OAuth con Google Calendar (solo profesionales). */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "nutritionist") return NextResponse.redirect(new URL("/login", request.url));
  const cfg = googleConfig();
  if (!cfg.ready) return NextResponse.redirect(new URL("/configuracion?google=no_configurado", request.url));

  const state = crypto.randomUUID();
  (await cookies()).set("g_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/google", maxAge: 600 });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: cfg.clientId!,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  return NextResponse.redirect(url);
}
