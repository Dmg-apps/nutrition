-- =============================================================================
-- NutriLife · Portal del paciente: preferencias declaradas, control de
-- automediciones y perfil.
-- =============================================================================

-- ¿Puede el paciente registrar mediciones? Lo decide el profesional.
alter table public.patients
  add column if not exists self_measurement text not null default 'desactivado'
    check (self_measurement in ('desactivado', 'libre', 'semanal', 'quincenal', 'mensual')),
  add column if not exists portal_show_progress boolean not null default true;

-- -----------------------------------------------------------------------------
-- Preferencias declaradas por el propio paciente (no sustituyen la ficha
-- clínica: el profesional las revisa e incorpora).
-- -----------------------------------------------------------------------------
create table public.patient_preferences (
  patient_id      uuid primary key references public.patients (id) on delete cascade,
  clinic_id       uuid not null references public.clinics (id) on delete cascade,
  allergies       text[] not null default '{}',
  intolerances    text[] not null default '{}',
  allergies_other text check (char_length(allergies_other) <= 500),
  likes           text[] not null default '{}',
  dislikes        text[] not null default '{}',
  notes           text check (char_length(notes) <= 2000),
  updated_at      timestamptz not null default now(),
  reviewed_at     timestamptz,
  reviewed_by     uuid references auth.users (id) on delete set null,
  constraint prefs_list_sizes check (cardinality(likes) <= 60 and cardinality(dislikes) <= 60)
);

create or replace function private.patient_preferences_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_clinic uuid;
begin
  select clinic_id into v_clinic from public.patients where id = new.patient_id;
  if v_clinic is null then raise exception 'Paciente inexistente'; end if;
  new.clinic_id := v_clinic;
  if private.is_nutritionist() then
    -- El profesional solo marca como revisado; no edita lo que declara el paciente.
    if tg_op = 'UPDATE' then
      new.allergies := old.allergies; new.intolerances := old.intolerances; new.allergies_other := old.allergies_other;
      new.likes := old.likes; new.dislikes := old.dislikes; new.notes := old.notes; new.updated_at := old.updated_at;
    end if;
  else
    new.updated_at := now();
    new.reviewed_at := case when tg_op = 'UPDATE' then old.reviewed_at else null end;
    new.reviewed_by := case when tg_op = 'UPDATE' then old.reviewed_by else null end;
  end if;
  return new;
end $$;

create trigger patient_preferences_guard before insert or update on public.patient_preferences
  for each row execute function private.patient_preferences_guard();
create trigger audit_patient_preferences after insert or update or delete on public.patient_preferences
  for each row execute function private.audit_row_change();
revoke execute on function private.patient_preferences_guard() from public, anon, authenticated;

alter table public.patient_preferences enable row level security;
revoke all on public.patient_preferences from anon;

create policy prefs_self_select on public.patient_preferences for select to authenticated
  using (patient_id = private.current_patient_id());
create policy prefs_self_insert on public.patient_preferences for insert to authenticated
  with check (patient_id = private.current_patient_id());
create policy prefs_self_update on public.patient_preferences for update to authenticated
  using (patient_id = private.current_patient_id())
  with check (patient_id = private.current_patient_id());
create policy prefs_staff_select on public.patient_preferences for select to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy prefs_staff_update on public.patient_preferences for update to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

-- -----------------------------------------------------------------------------
-- Automediciones: el paciente solo puede registrar si el profesional lo permite
-- y ha pasado el intervalo indicado desde su último registro.
-- -----------------------------------------------------------------------------
create or replace function private.self_measurement_next_date(p_patient uuid)
returns date
language sql stable security definer set search_path = '' as $$
  select case p.self_measurement
    when 'desactivado' then null
    when 'libre' then current_date
    else coalesce(
      (select max(m.measured_at) from public.measurements m where m.patient_id = p.id and m.source = 'patient')
        + case p.self_measurement when 'semanal' then 7 when 'quincenal' then 14 else 30 end,
      current_date)
  end
  from public.patients p where p.id = p_patient
$$;

create or replace function public.portal_measurement_status()
returns table (mode text, next_date date, show_progress boolean)
language sql stable security definer set search_path = '' as $$
  select p.self_measurement, private.self_measurement_next_date(p.id), p.portal_show_progress
  from public.patients p where p.id = private.current_patient_id()
$$;
revoke execute on function public.portal_measurement_status() from public, anon;
grant execute on function public.portal_measurement_status() to authenticated;
revoke execute on function private.self_measurement_next_date(uuid) from public, anon;
grant execute on function private.self_measurement_next_date(uuid) to authenticated;

drop policy if exists measurements_self_insert on public.measurements;
create policy measurements_self_insert on public.measurements for insert to authenticated
  with check (
    patient_id = private.current_patient_id()
    and source = 'patient'
    and measured_at <= current_date
    and private.self_measurement_next_date(patient_id) is not null
    and private.self_measurement_next_date(patient_id) <= current_date
  );

-- El paciente no ve sus mediciones si el profesional ha ocultado la evolución.
drop policy if exists measurements_self_select on public.measurements;
create policy measurements_self_select on public.measurements for select to authenticated
  using (
    patient_id = private.current_patient_id()
    and (select p.portal_show_progress from public.patients p where p.id = patient_id)
  );

-- -----------------------------------------------------------------------------
-- Perfil
-- -----------------------------------------------------------------------------
-- Cada usuario puede cambiar solo su nombre visible.
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- El paciente actualiza su teléfono (dato de contacto) sin tocar la ficha clínica.
create or replace function public.portal_update_contact(p_phone text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(coalesce(p_phone, '')) > 30 then raise exception 'Teléfono no válido'; end if;
  update public.patients set phone = nullif(trim(p_phone), '') where id = private.current_patient_id();
end $$;
revoke execute on function public.portal_update_contact(text) from public, anon;
grant execute on function public.portal_update_contact(text) to authenticated;

-- El paciente puede retirar o volver a dar el consentimiento de comunicaciones (art. 7.3 RGPD).
create or replace function public.portal_set_communications_consent(p_granted boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_patient uuid := private.current_patient_id();
begin
  if v_patient is null then raise exception 'Sin ficha de paciente'; end if;
  insert into public.consents (clinic_id, patient_id, consent_type, version, granted, notes)
  select p.clinic_id, p.id, 'comunicaciones', '2026-11', p_granted, 'Registrado por el paciente desde el portal'
  from public.patients p where p.id = v_patient;
end $$;
revoke execute on function public.portal_set_communications_consent(boolean) from public, anon;
grant execute on function public.portal_set_communications_consent(boolean) to authenticated;
