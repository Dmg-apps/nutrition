-- =============================================================================
-- NutriLife · Comidas fijas
-- Comidas que el paciente quiere hacer siempre (p. ej. desayuno de café con
-- leche y tostadas). El profesional las define en la ficha con alimentos del
-- catálogo; el paciente puede solicitarlas desde su portal en texto libre.
-- =============================================================================

-- En la ficha: [{ slot, title, exact, items: [{ food_id, name, grams }] }]
alter table public.patients
  add column if not exists fixed_meals jsonb not null default '[]'::jsonb;
alter table public.patients
  add constraint patients_fixed_meals_shape check (
    jsonb_typeof(fixed_meals) = 'array'
    and jsonb_array_length(fixed_meals) <= 6
    and octet_length(fixed_meals::text) <= 20000
  );

-- Solicitud del paciente: [{ slot, description }]
alter table public.patient_preferences
  add column if not exists fixed_meals jsonb not null default '[]'::jsonb;
alter table public.patient_preferences
  add constraint prefs_fixed_meals_shape check (
    jsonb_typeof(fixed_meals) = 'array'
    and jsonb_array_length(fixed_meals) <= 6
    and octet_length(fixed_meals::text) <= 4000
  );

-- El profesional no puede reescribir lo que declara el paciente (también las comidas fijas).
create or replace function private.patient_preferences_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_clinic uuid;
begin
  select clinic_id into v_clinic from public.patients where id = new.patient_id;
  if v_clinic is null then raise exception 'Paciente inexistente'; end if;
  new.clinic_id := v_clinic;
  if private.is_nutritionist() then
    if tg_op = 'UPDATE' then
      new.allergies := old.allergies; new.intolerances := old.intolerances; new.allergies_other := old.allergies_other;
      new.likes := old.likes; new.dislikes := old.dislikes; new.notes := old.notes; new.updated_at := old.updated_at;
      new.fixed_meals := old.fixed_meals;
    end if;
  else
    new.updated_at := now();
    new.reviewed_at := case when tg_op = 'UPDATE' then old.reviewed_at else null end;
    new.reviewed_by := case when tg_op = 'UPDATE' then old.reviewed_by else null end;
  end if;
  return new;
end $$;
revoke execute on function private.patient_preferences_guard() from public, anon, authenticated;
