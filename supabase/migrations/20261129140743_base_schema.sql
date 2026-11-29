-- =============================================================================
-- NutriLife · Esquema base (Fase 1-3)
--
-- Principios:
--   * Multi-consulta desde el día 1: toda fila clínica pertenece a una `clinic`.
--   * Aislamiento con Row Level Security (RLS). Ninguna tabla queda sin RLS.
--   * Dos roles de aplicación: 'nutritionist' (gestiona su consulta) y
--     'patient' (solo ve sus propios datos aprobados/compartidos).
--   * `clinic_id` lo fija el servidor (triggers), nunca se confía en el cliente.
--   * Registro de auditoría sin duplicar datos de salud (solo nombres de campos).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('nutritionist', 'patient');
create type public.biological_sex as enum ('female', 'male');
create type public.activity_level as enum ('sedentary', 'light', 'moderate', 'active', 'very_active');
create type public.measurement_source as enum ('nutritionist', 'patient');

-- -----------------------------------------------------------------------------
-- Consultas (tenants)
-- -----------------------------------------------------------------------------
create table public.clinics (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 2 and 120),
  professional_name text,
  professional_id   text,          -- nº de colegiado
  tax_id        text,              -- NIF (para facturación futura)
  address       text,
  phone         text,
  email         text,
  logo_path     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Perfiles de usuario (1:1 con auth.users). Solo los crea el servidor.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  role        public.app_role not null,
  full_name   text not null check (char_length(full_name) between 1 and 160),
  created_at  timestamptz not null default now()
);
create index profiles_clinic_idx on public.profiles (clinic_id);

-- -----------------------------------------------------------------------------
-- Funciones auxiliares para las políticas RLS.
-- SECURITY DEFINER para no recursar en RLS de `profiles`; search_path vacío.
-- -----------------------------------------------------------------------------
create or replace function public.current_clinic_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.clinic_id from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.is_nutritionist()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'nutritionist'
  )
$$;

-- -----------------------------------------------------------------------------
-- Pacientes y ficha clínica
-- -----------------------------------------------------------------------------
create table public.patients (
  id              uuid primary key default gen_random_uuid(),
  clinic_id       uuid not null references public.clinics (id) on delete cascade,
  user_id         uuid unique references auth.users (id) on delete set null,

  -- Datos generales
  first_name      text not null check (char_length(first_name) between 1 and 80),
  last_name       text not null check (char_length(last_name) between 1 and 120),
  email           text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone           text,
  birth_date      date not null check (birth_date > date '1900-01-01'),
  sex             public.biological_sex not null,
  occupation      text,
  activity_level  public.activity_level not null default 'sedentary',

  -- Deporte
  is_athlete               boolean not null default false,
  sport                    text,
  training_hours_per_week  numeric(4,1) check (training_hours_per_week is null or training_hours_per_week between 0 and 60),

  -- Salud y hábitos
  medication        text,
  medical_history   text,
  family_history    text,
  sleep_quality     smallint check (sleep_quality between 1 and 5),
  stress_level      smallint check (stress_level between 1 and 5),
  hydration_liters  numeric(3,1) check (hydration_liters is null or hydration_liters between 0 and 10),

  -- Alimentación
  diet_type         text not null default 'omnivora'
                    check (diet_type in ('omnivora','vegetariana','ovolactovegetariana','ovovegetariana',
                                         'lactovegetariana','vegana','pescetariana','keto','sin_gluten','otra')),
  diet_type_other   text,
  allergies         text[] not null default '{}',
  intolerances      text[] not null default '{}',
  allergies_other   text,
  aversions         text[] not null default '{}',
  aversions_notes   text,

  -- Ayuno intermitente
  fasting_enabled       boolean not null default false,
  fasting_hours         smallint check (fasting_hours is null or fasting_hours between 8 and 23),
  eating_window_start   time,
  eating_window_end     time,
  fasting_meals         smallint check (fasting_meals is null or fasting_meals between 1 and 6),

  -- Salud específica por sexo (estructura validada en la aplicación con Zod)
  female_health     jsonb not null default '{}'::jsonb,
  male_health       jsonb not null default '{}'::jsonb,
  other_clinical    text,

  -- Objetivos
  goals             text[] not null default '{}',
  goals_notes       text,

  archived_at   timestamptz,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint fasting_consistency check (
    fasting_enabled = false
    or (fasting_hours is not null and eating_window_start is not null
        and eating_window_end is not null and fasting_meals is not null)
  )
);
create index patients_clinic_idx on public.patients (clinic_id) where archived_at is null;
create index patients_name_idx on public.patients (clinic_id, last_name, first_name);

create or replace function public.current_patient_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select pt.id from public.patients pt where pt.user_id = auth.uid()
$$;

-- -----------------------------------------------------------------------------
-- Antropometría (histórico)
-- -----------------------------------------------------------------------------
create table public.measurements (
  id              uuid primary key default gen_random_uuid(),
  clinic_id       uuid not null references public.clinics (id) on delete cascade,
  patient_id      uuid not null references public.patients (id) on delete cascade,
  measured_at     date not null default current_date,
  weight_kg       numeric(5,2) check (weight_kg is null or weight_kg between 1 and 400),
  height_cm       numeric(4,1) check (height_cm is null or height_cm between 40 and 250),
  bmi             numeric(4,1) generated always as (
                    case when weight_kg is not null and height_cm is not null
                         then round(weight_kg / ((height_cm / 100.0) * (height_cm / 100.0)), 1)
                    end
                  ) stored,
  body_fat_pct    numeric(4,1) check (body_fat_pct is null or body_fat_pct between 2 and 75),
  muscle_mass_kg  numeric(5,2) check (muscle_mass_kg is null or muscle_mass_kg between 1 and 200),
  waist_cm        numeric(5,1) check (waist_cm is null or waist_cm between 20 and 300),
  hip_cm          numeric(5,1) check (hip_cm is null or hip_cm between 20 and 300),
  other_perimeters jsonb not null default '{}'::jsonb,
  notes           text,
  source          public.measurement_source not null default 'nutritionist',
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint measurement_has_value check (
    coalesce(weight_kg, height_cm, body_fat_pct, muscle_mass_kg, waist_cm, hip_cm) is not null
    or other_perimeters <> '{}'::jsonb
  )
);
create index measurements_patient_idx on public.measurements (patient_id, measured_at desc);

-- -----------------------------------------------------------------------------
-- Notas de consulta (solo profesional)
-- -----------------------------------------------------------------------------
create table public.consultation_notes (
  id          uuid primary key default gen_random_uuid(),
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  patient_id  uuid not null references public.patients (id) on delete cascade,
  note_date   date not null default current_date,
  title       text check (title is null or char_length(title) <= 160),
  content     text not null check (char_length(content) between 1 and 20000),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index notes_patient_idx on public.consultation_notes (patient_id, note_date desc);

-- -----------------------------------------------------------------------------
-- Consentimientos (RGPD)
-- -----------------------------------------------------------------------------
create table public.consents (
  id            uuid primary key default gen_random_uuid(),
  clinic_id     uuid not null references public.clinics (id) on delete cascade,
  patient_id    uuid not null references public.patients (id) on delete cascade,
  consent_type  text not null check (consent_type in ('tratamiento_datos','tratamiento_ia','comunicaciones')),
  version       text not null,
  granted       boolean not null,
  recorded_at   timestamptz not null default now(),
  recorded_by   uuid references auth.users (id) on delete set null,
  notes         text
);
create index consents_patient_idx on public.consents (patient_id, consent_type, recorded_at desc);

-- -----------------------------------------------------------------------------
-- Auditoría (sin valores clínicos: solo qué tabla, qué registro y qué campos)
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id              bigint generated always as identity primary key,
  clinic_id       uuid,
  actor_id        uuid,
  action          text not null,
  table_name      text not null,
  record_id       uuid,
  changed_fields  text[],
  created_at      timestamptz not null default now()
);
create index audit_clinic_idx on public.audit_log (clinic_id, created_at desc);

-- =============================================================================
-- Triggers
-- =============================================================================

-- updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger clinics_touch before update on public.clinics
  for each row execute function public.touch_updated_at();
create trigger patients_touch before update on public.patients
  for each row execute function public.touch_updated_at();
create trigger notes_touch before update on public.consultation_notes
  for each row execute function public.touch_updated_at();

-- Pacientes: clinic_id y created_by los fija el servidor; clinic_id es inmutable.
create or replace function public.patients_set_ownership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.clinic_id := public.current_clinic_id();
      new.created_by := auth.uid();
    end if;
    if new.clinic_id is null then
      raise exception 'clinic_id requerido';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.clinic_id is distinct from old.clinic_id then
      raise exception 'No se puede cambiar la consulta de un paciente';
    end if;
    -- El vínculo con la cuenta del portal solo lo gestiona el servidor (service role).
    if auth.uid() is not null and new.user_id is distinct from old.user_id then
      raise exception 'El vínculo de acceso al portal solo puede cambiarse desde el servidor';
    end if;
  end if;
  return new;
end $$;

create trigger patients_ownership before insert or update on public.patients
  for each row execute function public.patients_set_ownership();

-- Tablas hijas: clinic_id siempre igual al del paciente; created_by = usuario actual.
create or replace function public.child_set_ownership()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_clinic uuid;
begin
  select clinic_id into v_clinic from public.patients where id = new.patient_id;
  if v_clinic is null then
    raise exception 'Paciente inexistente';
  end if;
  if tg_op = 'UPDATE' and new.patient_id is distinct from old.patient_id then
    raise exception 'No se puede mover un registro a otro paciente';
  end if;
  new.clinic_id := v_clinic;
  if tg_op = 'INSERT' and auth.uid() is not null then
    if tg_table_name = 'consents' then
      new.recorded_by := auth.uid();
    else
      new.created_by := auth.uid();
    end if;
  end if;
  return new;
end $$;

create trigger measurements_ownership before insert or update on public.measurements
  for each row execute function public.child_set_ownership();
create trigger notes_ownership before insert or update on public.consultation_notes
  for each row execute function public.child_set_ownership();
create trigger consents_ownership before insert or update on public.consents
  for each row execute function public.child_set_ownership();

-- Mediciones introducidas por el paciente: siempre marcadas como 'patient'.
create or replace function public.measurements_source_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_nutritionist() then
    new.source := 'patient';
  end if;
  return new;
end $$;

create trigger measurements_source before insert or update on public.measurements
  for each row execute function public.measurements_source_guard();

-- Auditoría genérica
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_fields text[];
  v_row jsonb;
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_fields
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key not in ('updated_at');
    if v_fields is null then
      return new;
    end if;
  end if;
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into public.audit_log (clinic_id, actor_id, action, table_name, record_id, changed_fields)
  values (
    coalesce((v_row ->> 'clinic_id')::uuid, case when tg_table_name = 'clinics' then (v_row ->> 'id')::uuid end),
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    (v_row ->> 'id')::uuid,
    v_fields
  );
  return coalesce(new, old);
end $$;

create trigger audit_clinics after update on public.clinics
  for each row execute function public.audit_row_change();
create trigger audit_patients after insert or update or delete on public.patients
  for each row execute function public.audit_row_change();
create trigger audit_measurements after insert or update or delete on public.measurements
  for each row execute function public.audit_row_change();
create trigger audit_notes after insert or update or delete on public.consultation_notes
  for each row execute function public.audit_row_change();
create trigger audit_consents after insert or update or delete on public.consents
  for each row execute function public.audit_row_change();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.clinics            enable row level security;
alter table public.profiles           enable row level security;
alter table public.patients           enable row level security;
alter table public.measurements       enable row level security;
alter table public.consultation_notes enable row level security;
alter table public.consents           enable row level security;
alter table public.audit_log          enable row level security;

-- Nadie anónimo toca nada.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.current_clinic_id(), public.is_nutritionist(), public.current_patient_id()
  to authenticated;

-- Clínicas
create policy clinics_select on public.clinics for select to authenticated
  using (id = public.current_clinic_id());
create policy clinics_update on public.clinics for update to authenticated
  using (id = public.current_clinic_id() and public.is_nutritionist())
  with check (id = public.current_clinic_id() and public.is_nutritionist());

-- Perfiles: cada uno ve el suyo; el profesional ve los de su consulta.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or (public.is_nutritionist() and clinic_id = public.current_clinic_id()));

-- Pacientes
create policy patients_staff_all on public.patients for all to authenticated
  using (public.is_nutritionist() and clinic_id = public.current_clinic_id())
  with check (public.is_nutritionist() and clinic_id = public.current_clinic_id());
create policy patients_self_select on public.patients for select to authenticated
  using (user_id = auth.uid());

-- Mediciones
create policy measurements_staff_all on public.measurements for all to authenticated
  using (public.is_nutritionist() and clinic_id = public.current_clinic_id())
  with check (public.is_nutritionist() and clinic_id = public.current_clinic_id());
create policy measurements_self_select on public.measurements for select to authenticated
  using (patient_id = public.current_patient_id());
create policy measurements_self_insert on public.measurements for insert to authenticated
  with check (patient_id = public.current_patient_id() and source = 'patient');

-- Notas de consulta: exclusivamente el profesional.
create policy notes_staff_all on public.consultation_notes for all to authenticated
  using (public.is_nutritionist() and clinic_id = public.current_clinic_id())
  with check (public.is_nutritionist() and clinic_id = public.current_clinic_id());

-- Consentimientos
create policy consents_staff_all on public.consents for all to authenticated
  using (public.is_nutritionist() and clinic_id = public.current_clinic_id())
  with check (public.is_nutritionist() and clinic_id = public.current_clinic_id());
create policy consents_self_select on public.consents for select to authenticated
  using (patient_id = public.current_patient_id());

-- Auditoría: solo lectura para el profesional. Sin políticas de escritura:
-- únicamente los triggers (SECURITY DEFINER) insertan.
create policy audit_staff_select on public.audit_log for select to authenticated
  using (public.is_nutritionist() and clinic_id = public.current_clinic_id());
revoke insert, update, delete on public.audit_log from authenticated;
