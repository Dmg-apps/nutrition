-- Mueve las funciones auxiliares fuera del esquema expuesto por la API
-- (PostgREST solo expone `public`). Las políticas RLS y los triggers
-- referencian las funciones por OID, así que siguen funcionando.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

alter function public.current_clinic_id()        set schema private;
alter function public.is_nutritionist()          set schema private;
alter function public.current_patient_id()       set schema private;
alter function public.touch_updated_at()         set schema private;
alter function public.patients_set_ownership()   set schema private;
alter function public.child_set_ownership()      set schema private;
alter function public.measurements_source_guard() set schema private;
alter function public.audit_row_change()         set schema private;

-- Funciones de trigger: nadie necesita ejecutarlas directamente.
revoke execute on function private.touch_updated_at(), private.patients_set_ownership(),
  private.child_set_ownership(), private.measurements_source_guard(), private.audit_row_change()
  from public, anon, authenticated;

-- Funciones usadas en políticas RLS: solo usuarios autenticados.
revoke execute on function private.current_clinic_id(), private.is_nutritionist(), private.current_patient_id()
  from public, anon;
grant execute on function private.current_clinic_id(), private.is_nutritionist(), private.current_patient_id()
  to authenticated;

-- Los cuerpos plpgsql llaman a las auxiliares por nombre: actualizarlos.
create or replace function private.patients_set_ownership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.clinic_id := private.current_clinic_id();
      new.created_by := auth.uid();
    end if;
    if new.clinic_id is null then
      raise exception 'clinic_id requerido';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.clinic_id is distinct from old.clinic_id then
      raise exception 'No se puede cambiar la consulta de un paciente';
    end if;
    if auth.uid() is not null and new.user_id is distinct from old.user_id then
      raise exception 'El vínculo de acceso al portal solo puede cambiarse desde el servidor';
    end if;
  end if;
  return new;
end $$;

create or replace function private.measurements_source_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_nutritionist() then
    new.source := 'patient';
  end if;
  return new;
end $$;

revoke execute on function private.patients_set_ownership(), private.measurements_source_guard()
  from public, anon, authenticated;
