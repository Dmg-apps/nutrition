-- =============================================================================
-- NutriLife · Integración con Google Calendar (+ Meet)
-- =============================================================================

-- Tokens de Google: cifrados en la aplicación (AES-GCM) y SOLO accesibles con
-- la clave de servicio. RLS activado sin políticas: ningún usuario los lee.
create table public.google_connections (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  clinic_id         uuid not null references public.clinics (id) on delete cascade,
  google_email      text,
  refresh_token_enc text not null,
  calendar_id       text not null default 'primary',
  invite_patients   boolean not null default true,
  connected_at      timestamptz not null default now()
);
alter table public.google_connections enable row level security;
revoke all on public.google_connections from anon, authenticated;

-- Estado de la conexión visible para el propio profesional (sin el token).
create or replace function public.my_google_connection()
returns table (google_email text, calendar_id text, invite_patients boolean, connected_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.google_email, g.calendar_id, g.invite_patients, g.connected_at
  from public.google_connections g where g.user_id = auth.uid()
$$;
revoke execute on function public.my_google_connection() from public, anon;
grant execute on function public.my_google_connection() to authenticated;

alter table public.appointments
  add column if not exists google_event_id text,
  add column if not exists meet_url text check (meet_url is null or meet_url ~ '^https://meet\.google\.com/');

-- El enlace de Meet también lo ve el paciente en su portal.
drop function if exists public.portal_appointments();
create or replace function public.portal_appointments()
returns table (id uuid, starts_at timestamptz, duration_min smallint, kind public.appointment_kind,
               mode public.appointment_mode, status public.appointment_status, location text, meet_url text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at, a.duration_min, a.kind, a.mode, a.status, a.location, a.meet_url
  from public.appointments a
  where a.patient_id = private.current_patient_id()
    and a.starts_at > now() - interval '180 days'
  order by a.starts_at
$$;
revoke execute on function public.portal_appointments() from public, anon;
grant execute on function public.portal_appointments() to authenticated;

-- Los recordatorios incluyen el enlace de Meet.
drop function if exists private.appointments_due_reminders(int);
create or replace function private.appointments_due_reminders(p_hours int default 24)
returns table (appointment_id uuid, starts_at timestamptz, duration_min smallint, mode public.appointment_mode,
               location text, timezone text, patient_first_name text, patient_email text, patient_phone text,
               clinic_name text, professional_name text, clinic_phone text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at, a.duration_min, a.mode, coalesce(a.meet_url, a.location), c.timezone,
         p.first_name, p.email, p.phone, c.name, c.professional_name, c.phone
  from public.appointments a
  join public.patients p on p.id = a.patient_id
  join public.clinics c on c.id = a.clinic_id
  where a.status in ('pendiente', 'confirmada')
    and a.reminder_sent_at is null
    and a.starts_at > now()
    and a.starts_at <= now() + make_interval(hours => p_hours)
    and p.archived_at is null
    and (
      select cs.granted from public.consents cs
      where cs.patient_id = p.id and cs.consent_type = 'comunicaciones'
      order by cs.recorded_at desc limit 1
    ) is true
$$;
revoke execute on function private.appointments_due_reminders(int) from public, anon, authenticated;
grant execute on function private.appointments_due_reminders(int) to service_role;
