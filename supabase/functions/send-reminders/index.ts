// Supabase Edge Function · Recordatorios de citas (se invoca cada hora desde pg_cron).
//
// Seguridad: exige la cabecera x-cron-secret (secreto CRON_SECRET). Usa la
// conexión directa a Postgres que Supabase inyecta (SUPABASE_DB_URL); no expone
// datos: solo envía avisos a pacientes con consentimiento de comunicaciones.
//
// Secretos (Edge Functions → Secrets):
//   CRON_SECRET     · obligatorio
//   SMTP_PASS       · obligatorio para correo (contraseña de aplicación de Gmail)
//   SMTP_USER       · por defecto contact.nutrilife.app@gmail.com
//   SMTP_HOST/PORT  · por defecto smtp.gmail.com / 465
//   APP_URL         · por defecto https://app.nutrilife.workers.dev (enlace al portal en el correo)
//   WHATSAPP_TOKEN + WHATSAPP_PHONE_ID (+ WHATSAPP_TEMPLATE) · opcional (WhatsApp Business Cloud API)
import postgres from "npm:postgres@3.4.5";
import nodemailer from "npm:nodemailer@6.9.16";

interface Due {
  appointment_id: string;
  starts_at: Date;
  duration_min: number;
  mode: "presencial" | "online" | "telefono";
  location: string | null;
  timezone: string;
  patient_first_name: string;
  patient_email: string | null;
  patient_phone: string | null;
  clinic_name: string;
  professional_name: string | null;
  clinic_phone: string | null;
}

const env = (k: string, d = "") => Deno.env.get(k) ?? d;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function whenText(d: Due) {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: d.timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d.starts_at));
}

function modeText(d: Due) {
  if (d.mode === "online") return d.location ? `Online · ${d.location}` : "Online";
  if (d.mode === "telefono") return "Por teléfono";
  return d.location ? `Presencial · ${d.location}` : "Presencial";
}

// Enlace al portal (requiere iniciar sesión): el correo no lleva enlaces que confirmen sin autenticación.
function portalUrl() {
  return `${env("APP_URL", "https://app.nutrilife.workers.dev").replace(/\/$/, "")}/portal`;
}

function emailHtml(d: Due) {
  const who = escapeHtml(d.professional_name || d.clinic_name);
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#141417">
  <h2 style="font-size:18px">Recordatorio de tu cita</h2>
  <p>Hola, ${escapeHtml(d.patient_first_name)}:</p>
  <p>Te recordamos tu cita con <strong>${who}</strong>:</p>
  <p style="padding:12px 16px;border:1px solid #e6e6e9;border-radius:8px">
    <strong style="text-transform:capitalize">${escapeHtml(whenText(d))}</strong><br>
    ${escapeHtml(modeText(d))} · ${d.duration_min} min
  </p>
  <p>Confirma tu asistencia o avísanos si no puedes venir desde tu portal:</p>
  <p><a href="${portalUrl()}" style="display:inline-block;padding:10px 16px;background:#141417;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">Confirmar o avisar desde mi portal</a></p>
  ${d.clinic_phone ? `<p>También puedes llamarnos al ${escapeHtml(d.clinic_phone)}.</p>` : ""}
  <p style="color:#6e6e78;font-size:12px">${escapeHtml(d.clinic_name)} · Recibes este aviso porque aceptaste las comunicaciones relacionadas con tu seguimiento.</p>
</div>`;
}

function mailer() {
  const port = Number(env("SMTP_PORT", "465"));
  return nodemailer.createTransport({
    host: env("SMTP_HOST", "smtp.gmail.com"),
    port,
    secure: port === 465,
    auth: { user: env("SMTP_USER", "contact.nutrilife.app@gmail.com"), pass: env("SMTP_PASS") },
    connectionTimeout: 15000,
  });
}

async function sendWhatsApp(d: Due): Promise<boolean> {
  const token = env("WHATSAPP_TOKEN");
  const phoneId = env("WHATSAPP_PHONE_ID");
  if (!token || !phoneId || !d.patient_phone) return false; // Integración preparada, no configurada.
  const to = d.patient_phone.replace(/[^\d]/g, "");
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: env("WHATSAPP_TEMPLATE", "recordatorio_cita"),
        language: { code: "es" },
        components: [{ type: "body", parameters: [{ type: "text", text: d.patient_first_name }, { type: "text", text: whenText(d) }] }],
      },
    }),
  });
  return res.ok;
}

Deno.serve(async (req) => {
  const secret = env("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("No autorizado", { status: 401 });
  }
  const dryRun = new URL(req.url).searchParams.get("dry_run") === "1";
  // Prueba de la configuración de correo: envía un mensaje a la propia cuenta remitente (nunca a pacientes).
  if (new URL(req.url).searchParams.get("smtp_test") === "1") {
    const user = env("SMTP_USER", "contact.nutrilife.app@gmail.com");
    if (!env("SMTP_PASS")) return Response.json({ ok: false, error: "Falta el secreto SMTP_PASS" });
    const transport = mailer();
    try {
      await transport.sendMail({
        from: `NutriLife <${user}>`,
        to: user,
        subject: "Prueba de recordatorios NutriLife",
        text: "Si lees esto, los recordatorios de citas por correo están bien configurados.",
      });
      return Response.json({ ok: true, to: user });
    } catch (e) {
      return Response.json({ ok: false, error: e instanceof Error ? e.message : String(e) });
    } finally {
      transport.close();
    }
  }
  const sql = postgres(env("SUPABASE_DB_URL"), { prepare: false, max: 1 });
  const results: Array<{ id: string; channel: string | null; ok: boolean; error?: string }> = [];
  let smtp: ReturnType<typeof mailer> | null = null;

  try {
    const due = await sql<Due[]>`select * from private.appointments_due_reminders(24)`;
    if (dryRun) {
      return Response.json({ dry_run: true, due: due.map((d) => ({ id: d.appointment_id, when: whenText(d), email: !!d.patient_email })) });
    }
    for (const d of due) {
      // Reserva atómica: evita dobles envíos si dos ejecuciones coinciden.
      const claimed = await sql`
        update public.appointments set reminder_sent_at = now()
        where id = ${d.appointment_id} and reminder_sent_at is null returning id`;
      if (!claimed.length) continue;
      let channel: "email" | "whatsapp" | null = null;
      try {
        if (d.patient_email && env("SMTP_PASS")) {
          smtp ??= mailer();
          await smtp.sendMail({
            from: `${d.clinic_name} <${env("SMTP_USER", "contact.nutrilife.app@gmail.com")}>`,
            to: d.patient_email,
            subject: `Recordatorio: tu cita del ${whenText(d)}`,
            html: emailHtml(d),
          });
          channel = "email";
        } else if (await sendWhatsApp(d)) {
          channel = "whatsapp";
        }
        if (!channel) throw new Error("Sin canal disponible (falta correo del paciente o SMTP_PASS)");
        await sql`update public.appointments set reminder_channel = ${channel} where id = ${d.appointment_id}`;
        results.push({ id: d.appointment_id, channel, ok: true });
      } catch (e) {
        // Libera la reserva para reintentarlo en la siguiente ejecución.
        await sql`update public.appointments set reminder_sent_at = null where id = ${d.appointment_id}`;
        results.push({ id: d.appointment_id, channel, ok: false, error: e instanceof Error ? e.message : String(e) });
      }
    }
    return Response.json({ sent: results.filter((r) => r.ok).length, results });
  } finally {
    smtp?.close();
    await sql.end();
  }
});
