import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { decryptSecret } from "./crypto";

export const GOOGLE_SCOPES = ["https://www.googleapis.com/auth/calendar.events", "openid", "email"];

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const tokenKey = process.env.GOOGLE_TOKEN_KEY;
  return {
    clientId,
    clientSecret,
    tokenKey,
    redirectUri: `${siteUrl()}/api/google/callback`,
    ready: !!(clientId && clientSecret && tokenKey),
  };
}

export function eventSummary(firstName: string, lastName: string): string {
  // Minimización de datos: nombre + inicial del apellido, nunca datos clínicos.
  return `Consulta NutriLife · ${firstName} ${lastName.charAt(0)}.`;
}

async function accessTokenFor(userId: string): Promise<{ token: string; calendarId: string; invite: boolean } | null> {
  const cfg = googleConfig();
  if (!cfg.ready) return null;
  const admin = createAdminClient();
  const { data: conn } = await admin.from("google_connections").select("refresh_token_enc, calendar_id, invite_patients").eq("user_id", userId).maybeSingle();
  if (!conn) return null;
  const refresh = await decryptSecret(conn.refresh_token_enc, cfg.tokenKey!);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId!, client_secret: cfg.clientSecret!, refresh_token: refresh, grant_type: "refresh_token" }),
  });
  if (!res.ok) throw new Error("Google rechazó la conexión. Vuelve a conectar tu cuenta en Configuración.");
  const body = (await res.json()) as { access_token: string };
  return { token: body.access_token, calendarId: conn.calendar_id, invite: conn.invite_patients };
}

export interface CalendarAppointment {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: "presencial" | "online" | "telefono";
  status: string;
  location: string | null;
  google_event_id: string | null;
  meet_url: string | null;
  patient: { first_name: string; last_name: string; email: string | null };
  patientConsentsCommunications: boolean;
  timezone: string;
}

/**
 * Crea o actualiza el evento en Google Calendar. Para citas online solicita un
 * enlace de Meet. Devuelve el id del evento y el enlace (si lo hay), o null si
 * Google no está conectado.
 */
export async function syncAppointmentEvent(userId: string, a: CalendarAppointment): Promise<{ eventId: string; meetUrl: string | null } | null> {
  const auth = await accessTokenFor(userId);
  if (!auth) return null;
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(auth.calendarId)}/events`;
  const invitePatient = auth.invite && a.patientConsentsCommunications && !!a.patient.email;
  const event: Record<string, unknown> = {
    summary: eventSummary(a.patient.first_name, a.patient.last_name),
    description: `Cita gestionada desde NutriLife.\n${siteUrl()}/agenda/${a.id}`,
    start: { dateTime: a.starts_at, timeZone: a.timezone },
    end: { dateTime: a.ends_at, timeZone: a.timezone },
    location: a.mode === "presencial" ? (a.location ?? undefined) : undefined,
    attendees: invitePatient ? [{ email: a.patient.email }] : [],
    reminders: { useDefault: true },
  };
  if (a.mode === "online" && !a.meet_url) {
    event.conferenceData = { createRequest: { requestId: a.id, conferenceSolutionKey: { type: "hangoutsMeet" } } };
  }
  const query = `?conferenceDataVersion=1&sendUpdates=${invitePatient ? "all" : "none"}`;
  const res = await fetch(a.google_event_id ? `${base}/${encodeURIComponent(a.google_event_id)}${query}` : `${base}${query}`, {
    method: a.google_event_id ? "PATCH" : "POST",
    headers: { Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });
  if (res.status === 404 && a.google_event_id) {
    // El evento se borró en Google: se vuelve a crear.
    return syncAppointmentEvent(userId, { ...a, google_event_id: null });
  }
  if (!res.ok) throw new Error(`Google Calendar respondió ${res.status}`);
  const body = (await res.json()) as { id: string; hangoutLink?: string };
  return { eventId: body.id, meetUrl: body.hangoutLink ?? a.meet_url ?? null };
}

export async function deleteAppointmentEvent(userId: string, eventId: string, notifyPatient: boolean): Promise<void> {
  const auth = await accessTokenFor(userId);
  if (!auth) return;
  await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(auth.calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=${notifyPatient ? "all" : "none"}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${auth.token}` } },
  );
}
