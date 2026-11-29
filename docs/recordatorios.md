# Recordatorios de citas

- **Función**: `supabase/functions/send-reminders` (Supabase Edge Functions, desplegada en producción).
- **Programación**: `pg_cron` ejecuta cada hora (minuto 7) una llamada HTTP (`pg_net`) a la función con la cabecera `x-cron-secret`. El secreto se guarda en Supabase Vault (`reminders_cron_secret`) y en el secreto `CRON_SECRET` de la función.
- **Qué envía**: citas pendientes o confirmadas de las próximas 24 h, sin recordatorio previo, de pacientes activos **con consentimiento de comunicaciones vigente** (RGPD). Si la cita se reprograma, el recordatorio se vuelve a enviar.
- **Correo**: Gmail SMTP. Requiere el secreto `SMTP_PASS` (contraseña de aplicación) en *Edge Functions → Secrets*.
- **WhatsApp (preparado)**: se activa añadiendo `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` y una plantilla aprobada (`WHATSAPP_TEMPLATE`, por defecto `recordatorio_cita`) de WhatsApp Business Cloud API. Se usa cuando el paciente no tiene correo.
- **Prueba sin enviar**: invocar con `?dry_run=1`.
