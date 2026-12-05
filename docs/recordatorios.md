# Recordatorios de citas

- **Función**: `supabase/functions/send-reminders` (Supabase Edge Functions, desplegada en producción).
- **Programación**: `pg_cron` ejecuta cada hora (minuto 7) una llamada HTTP (`pg_net`) a la función con la cabecera `x-cron-secret`. El secreto se guarda en Supabase Vault (`reminders_cron_secret`) y en el secreto `CRON_SECRET` de la función.
- **Qué envía**: citas pendientes o confirmadas de las próximas 24 h, sin recordatorio previo, de pacientes activos **con consentimiento de comunicaciones vigente** (RGPD). Si la cita se reprograma, el recordatorio se vuelve a enviar.
- **Correo**: Gmail SMTP. Requiere el secreto `SMTP_PASS` (contraseña de aplicación) en *Edge Functions → Secrets*.
- **WhatsApp (preparado)**: se activa añadiendo `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` y una plantilla aprobada (`WHATSAPP_TEMPLATE`, por defecto `recordatorio_cita`) de WhatsApp Business Cloud API. Se usa cuando el paciente no tiene correo.
- **Prueba sin enviar**: invocar con `?dry_run=1`.
- **Prueba de correo**: `?smtp_test=1` envía un mensaje solo a la cuenta remitente (SMTP_USER), nunca a pacientes.
- **Enlace del correo**: lleva al portal (`APP_URL`/portal), donde el paciente inicia sesión y confirma o avisa de que no puede asistir.

## Avisos conocidos del asesor de seguridad de Supabase

- `authenticated_security_definer_function_executable` en `portal_appointments`, `portal_measurement_status`, `portal_update_contact` y `portal_set_communications_consent`: **intencionado**. Son la API acotada del portal; cada una actúa únicamente sobre la ficha del paciente autenticado (`private.current_patient_id()`) y existen para no exponer columnas internas (p. ej. notas de las citas).
- `auth_leaked_password_protection`: solo disponible en el plan Pro.
