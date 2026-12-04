-- =============================================================================
-- NutriLife · Confirmación de citas por el paciente
-- La cita que crea el profesional queda «pendiente» hasta que el paciente la
-- confirma desde su portal o avisa de que no puede asistir.
-- =============================================================================
alter table public.appointments
  add column if not exists patient_response text check (patient_response in ('confirmada', 'no_puede')),
  add column if not exists patient_responded_at timestamptz,
  add column if not exists patient_message text check (char_length(patient_message) <= 500),
  add column if not exists response_reviewed_at timestamptz;

-- Si se reprograma, el recordatorio se reenvía y hay que volver a confirmar.
create or replace function private.appointments_set_end()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.ends_at := new.starts_at + make_interval(mins => new.duration_min);
  if tg_op = 'UPDATE' and new.starts_at is distinct from old.starts_at then
    new.reminder_sent_at := null;
    new.reminder_channel := null;
    new.patient_response := null;
    new.patient_responded_at := null;
    new.patient_message := null;
    new.response_reviewed_at := null;
    if new.status = 'confirmada' and old.status = 'confirmada' then
      new.status := 'pendiente';
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.appointments_set_end() from public, anon, authenticated;

-- Respuesta del paciente: solo sobre sus propias citas futuras y activas.
create or replace function public.portal_respond_appointment(p_appointment uuid, p_response text, p_message text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_patient uuid := private.current_patient_id();
begin
  if v_patient is null then raise exception 'Sin ficha de paciente'; end if;
  if p_response not in ('confirmada', 'no_puede') then raise exception 'Respuesta no válida'; end if;
  if char_length(coalesce(p_message, '')) > 500 then raise exception 'Mensaje demasiado largo'; end if;
  update public.appointments
  set patient_response = p_response,
      patient_responded_at = now(),
      patient_message = nullif(trim(p_message), ''),
      response_reviewed_at = null,
      status = case when p_response = 'confirmada' then 'confirmada'::public.appointment_status else 'pendiente'::public.appointment_status end
  where id = p_appointment
    and patient_id = v_patient
    and status in ('pendiente', 'confirmada')
    and starts_at > now();
  if not found then raise exception 'Cita no disponible'; end if;
end $$;
revoke execute on function public.portal_respond_appointment(uuid, text, text) from public, anon;
grant execute on function public.portal_respond_appointment(uuid, text, text) to authenticated;

drop function if exists public.portal_appointments();
create or replace function public.portal_appointments()
returns table (id uuid, starts_at timestamptz, duration_min smallint, kind public.appointment_kind,
               mode public.appointment_mode, status public.appointment_status, location text, meet_url text,
               patient_response text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.starts_at, a.duration_min, a.kind, a.mode, a.status, a.location, a.meet_url, a.patient_response
  from public.appointments a
  where a.patient_id = private.current_patient_id()
    and a.starts_at > now() - interval '180 days'
  order by a.starts_at
$$;
revoke execute on function public.portal_appointments() from public, anon;
grant execute on function public.portal_appointments() to authenticated;
