-- Corrección: la restricción única (clinic_id, source, source_code) es NULLS NOT DISTINCT y el
-- disparador de propiedad vaciaba source_code en cada alimento propio, así que dos alimentos
-- propios de la misma consulta chocaban: solo se podía crear uno. Ahora cada alimento propio
-- recibe un código único; el catálogo base conserva su código oficial (y el upsert del seed).
create or replace function private.set_clinic_ownership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.clinic_id := private.current_clinic_id();
    new.created_by := auth.uid();
    if tg_table_name = 'foods' then
      new.source := 'propio';
      new.source_code := gen_random_uuid()::text;
    end if;
  elsif tg_op = 'UPDATE' and new.clinic_id is distinct from old.clinic_id then
    raise exception 'No se puede cambiar la consulta de un registro';
  end if;
  return new;
end $$;

alter table public.foods alter column source_code drop default;
update public.foods set source_code = id::text where source = 'propio' and source_code is null;
