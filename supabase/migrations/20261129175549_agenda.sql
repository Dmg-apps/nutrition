-- =============================================================================
-- NutriLife · Agenda y recordatorios (Fase 7)
-- =============================================================================
create extension if not exists btree_gist with schema extensions;

alter table public.clinics add column if not exists timezone text not null default 'Europe/Madrid';

create type public.appointment_status as enum ('pendiente', 'confirmada', 'cancelada', 'completada');
create type public.appointment_kind as enum ('primera', 'seguimiento', 'revision', 'otra');
create type public.appointment_mode as enum ('presencial', 'online', 'telefono');

create table public.appointments (
  id               uuid primary key default gen_random_uuid(),
  clinic_id        uuid not null references public.clinics (id) on delete cascade,
  patient_id       uuid not null references public.patients (id) on delete cascade,
  starts_at        timestamptz not null,
  duration_min     smallint not null default 45 check (duration_min between 5 and 480),
  ends_at          timestamptz not null,
  kind             public.appointment_kind not null default 'seguimiento',
  mode             public.appointment_mode not null default 'presencial',
  status           public.appointment_status not null default 'pendiente',
  location         text check (char_length(location) <= 300),
  notes            text check (char_length(notes) <= 5000),          -- internas: nunca visibles al paciente
  cancelled_reason text check (char_length(cancelled_reason) <= 500),
  reminder_sent_at timestamptz,
  reminder_channel text check (reminder_channel in ('email', 'whatsapp')),
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Dos citas activas de la misma consulta no pueden solaparse.
  constraint appointments_no_overlap exclude using gist (
    clinic_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelada')
);
create index appointments_clinic_time_idx on public.appointments (clinic_id, starts_at);
create index appointments_patient_idx on public.appointments (patient_id, starts_at desc);
create index appointments_reminder_idx on public.appointments (starts_at)
  where reminder_sent_at is null and status in ('pendiente', 'confirmada');

-- ends_at siempre derivado de starts_at + duración (no lo decide el cliente).
create or replace function private.appointments_set_end()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.duration_min);
  -- Si se reprograma, el recordatorio debe volver a enviarse.
  if tg_op = 'UPDATE' and new.starts_at is distinct from old.starts_at then
    new.reminder_sent_at := null;
    new.reminder_channel := null;
  end if;
  return new;
end $$;

create trigger appointments_end before insert or update on public.appointments
  for each row execute function private.appointments_set_end();
create trigger appointments_touch before update on public.appointments
  for each row execute function private.touch_updated_at();
create trigger appointments_ownership before insert or update on public.appointments
  for each row execute function private.child_set_ownership();
create trigger audit_appointments after insert or update or delete on public.appointments
  for each row execute function private.audit_row_change();

revoke execute on function private.appointments_set_end() from public, anon, authenticated;

alter table public.appointments enable row level security;
revoke all on public.appointments from anon;

create policy appointments_staff_all on public.appointments for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

-- El paciente consulta sus citas SIN las notas internas: función con columnas acotadas.
create or replace function public.portal_appointments()
returns table (id uuid, starts_at timestamptz, duration_min smallint, kind public.appointment_kind,
               mode public.appointment_mode, status public.appointment_status, location text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at, a.duration_min, a.kind, a.mode, a.status, a.location
  from public.appointments a
  where a.patient_id = private.current_patient_id()
    and a.starts_at > now() - interval '180 days'
  order by a.starts_at
$$;
revoke execute on function public.portal_appointments() from public, anon;
grant execute on function public.portal_appointments() to authenticated;

-- -----------------------------------------------------------------------------
-- Recordatorios: citas de las próximas 24 h pendientes de aviso, solo si el
-- paciente ha dado su consentimiento de comunicaciones (RGPD). Solo para la
-- función de servidor (service_role).
-- -----------------------------------------------------------------------------
create or replace function private.appointments_due_reminders(p_hours int default 24)
returns table (appointment_id uuid, starts_at timestamptz, duration_min smallint, mode public.appointment_mode,
               location text, timezone text, patient_first_name text, patient_email text, patient_phone text,
               clinic_name text, professional_name text, clinic_phone text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at, a.duration_min, a.mode, a.location, c.timezone,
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
grant usage on schema private to service_role;
