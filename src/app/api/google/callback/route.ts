import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { googleConfig } from "@/lib/google/calendar";
import { encryptSecret } from "@/lib/google/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/** Recibe el código de Google, lo canjea y guarda el token de refresco cifrado. */
export async function GET(request: NextRequest) {
  const back = (status: string) => NextResponse.redirect(new URL(`/configuracion?google=${status}`, request.url));
  const user = await getSessionUser();
  if (!user || user.role !== "nutritionist") return NextResponse.redirect(new URL("/login", request.url));
  const cfg = googleConfig();
  if (!cfg.ready) return back("no_configurado");

  const jar = await cookies();
  const expected = jar.get("g_oauth_state")?.value;
  jar.delete({ name: "g_oauth_state", path: "/api/google" });
  const { searchParams } = request.nextUrl;
  if (searchParams.get("error")) return back("cancelado");
  if (!expected || searchParams.get("state") !== expected) return back("error");
  const code = searchParams.get("code");
  if (!code) return back("error");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: cfg.clientId!, client_secret: cfg.clientSecret!, redirect_uri: cfg.redirectUri, grant_type: "authorization_code" }),
  });
  if (!res.ok) return back("error");
  const tokens = (await res.json()) as { refresh_token?: string; id_token?: string; scope?: string };
  if (!tokens.refresh_token) return back("sin_permiso");
  if (!tokens.scope?.includes("calendar.events")) return back("sin_permiso");

  let email: string | null = null;
  try {
    // El id_token llega directamente de Google por TLS: solo leemos el correo.
    const payload = JSON.parse(atob(tokens.id_token!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    email = typeof payload.email === "string" ? payload.email : null;
  } catch {
    email = null;
  }

  const admin = createAdminClient();
  const { error } = await admin.from("google_connections").upsert({
    user_id: user.id,
    clinic_id: user.clinicId,
    google_email: email,
    refresh_token_enc: await encryptSecret(tokens.refresh_token, cfg.tokenKey!),
    connected_at: new Date().toISOString(),
  });
  return back(error ? "error" : "conectado");
}
