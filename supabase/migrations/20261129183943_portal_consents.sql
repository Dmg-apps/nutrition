-- El paciente gestiona sus propios consentimientos desde el portal (art. 7 RGPD).
create or replace function public.portal_set_consent(p_type text, p_granted boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_patient uuid := private.current_patient_id();
begin
  if v_patient is null then raise exception 'Sin ficha de paciente'; end if;
  if p_type not in ('tratamiento_datos', 'tratamiento_ia', 'comunicaciones') then
    raise exception 'Tipo de consentimiento no válido';
  end if;
  insert into public.consents (clinic_id, patient_id, consent_type, version, granted, notes)
  select p.clinic_id, p.id, p_type, '2026-11', p_granted, 'Registrado por el paciente desde el portal'
  from public.patients p where p.id = v_patient;
end $$;
revoke execute on function public.portal_set_consent(text, boolean) from public, anon;
grant execute on function public.portal_set_consent(text, boolean) to authenticated;

drop function if exists public.portal_set_communications_consent(boolean);
