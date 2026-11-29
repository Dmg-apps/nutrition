-- =============================================================================
-- NutriLife · Planes nutricionales (Fase 6)
--
--  * Un plan es siempre BORRADOR hasta que el profesional lo aprueba: la IA
--    nunca aprueba. Un plan aprobado queda bloqueado; para cambiarlo se crea
--    una nueva versión.
--  * Las cantidades se guardan en gramos por alimento; kcal y macros se
--    calculan siempre desde la base de alimentos.
--  * El paciente solo ve planes aprobados de su propia ficha.
-- =============================================================================
create type public.plan_status as enum ('borrador', 'aprobado', 'archivado');

create table public.diet_plans (
  id               uuid primary key default gen_random_uuid(),
  clinic_id        uuid not null references public.clinics (id) on delete cascade,
  patient_id       uuid not null references public.patients (id) on delete cascade,
  parent_id        uuid references public.diet_plans (id) on delete set null,
  version          smallint not null default 1,
  title            text not null check (char_length(title) between 2 and 160),
  status           public.plan_status not null default 'borrador',
  start_date       date,
  days             smallint not null check (days between 1 and 14),
  meals_per_day    smallint not null check (meals_per_day between 1 and 6),
  params           jsonb not null default '{}'::jsonb,   -- parámetros elegidos al generar
  requirements     jsonb not null default '{}'::jsonb,   -- resultado del motor determinista
  recommendations  jsonb not null default '{}'::jsonb,   -- hidratación, hábitos, organización, suplementación
  warnings         text[] not null default '{}',
  generator        text not null default 'manual' check (generator in ('manual', 'ia')),
  ai_model         text,
  notes            text check (char_length(notes) <= 5000),
  created_by       uuid references auth.users (id) on delete set null,
  approved_at      timestamptz,
  approved_by      uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index diet_plans_patient_idx on public.diet_plans (patient_id, created_at desc);
create index diet_plans_clinic_idx on public.diet_plans (clinic_id, status);

create table public.diet_plan_meals (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null references public.diet_plans (id) on delete cascade,
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  day_index   smallint not null check (day_index between 0 and 13),
  slot        text not null check (slot in ('desayuno','media_manana','comida','merienda','cena','recena')),
  meal_time   time,
  title       text check (char_length(title) <= 160),
  recipe_id   uuid references public.recipes (id) on delete set null,
  target_kcal numeric(6,1),
  position    smallint not null default 0
);
create index diet_plan_meals_plan_idx on public.diet_plan_meals (plan_id, day_index, position);

create table public.diet_plan_items (
  id        uuid primary key default gen_random_uuid(),
  meal_id   uuid not null references public.diet_plan_meals (id) on delete cascade,
  plan_id   uuid not null references public.diet_plans (id) on delete cascade,
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  food_id   uuid not null references public.foods (id) on delete restrict,
  grams     numeric(7,1) not null check (grams > 0 and grams <= 3000),
  note      text check (char_length(note) <= 120),
  position  smallint not null default 0
);
create index diet_plan_items_meal_idx on public.diet_plan_items (meal_id, position);
create index diet_plan_items_food_idx on public.diet_plan_items (food_id);

-- -----------------------------------------------------------------------------
-- Integridad
-- -----------------------------------------------------------------------------
create trigger diet_plans_touch before update on public.diet_plans
  for each row execute function private.touch_updated_at();
create trigger diet_plans_ownership before insert or update on public.diet_plans
  for each row execute function private.child_set_ownership();
create trigger audit_diet_plans after insert or update or delete on public.diet_plans
  for each row execute function private.audit_row_change();

-- Aprobación: solo el profesional, con sello de quién y cuándo. Un plan
-- aprobado no se puede volver a borrador ni modificar su contenido.
create or replace function private.diet_plans_status_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'aprobado' and new.status = 'borrador' then
      raise exception 'Un plan aprobado no puede volver a borrador: crea una nueva versión';
    end if;
    if old.status <> 'borrador' and (new.days <> old.days or new.meals_per_day <> old.meals_per_day
        or new.recommendations is distinct from old.recommendations or new.requirements is distinct from old.requirements) then
      raise exception 'El plan ya no es un borrador y no se puede modificar';
    end if;
    if new.status = 'aprobado' and old.status <> 'aprobado' then
      new.approved_at := now();
      new.approved_by := auth.uid();
    end if;
  elsif tg_op = 'INSERT' and new.status <> 'borrador' then
    raise exception 'Los planes se crean siempre como borrador';
  end if;
  return new;
end $$;
create trigger diet_plans_status before insert or update on public.diet_plans
  for each row execute function private.diet_plans_status_guard();

-- Comidas e ingredientes: misma consulta que el plan y solo editables en borrador.
create or replace function private.diet_plan_children_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_plan uuid;
  v_status public.plan_status;
  v_clinic uuid;
  v_food_clinic uuid;
  v_food_exists boolean;
begin
  if tg_op = 'DELETE' then
    v_plan := old.plan_id;
  else
    v_plan := new.plan_id;
  end if;
  select status, clinic_id into v_status, v_clinic from public.diet_plans where id = v_plan;
  -- Si el plan se está borrando entero (cascada), se permite.
  if v_status is null then
    return coalesce(new, old);
  end if;
  if v_status <> 'borrador' then
    raise exception 'El plan está aprobado: crea una nueva versión para modificarlo';
  end if;
  if tg_op <> 'DELETE' then
    new.clinic_id := v_clinic;
    if tg_table_name = 'diet_plan_items' then
      select true, clinic_id into v_food_exists, v_food_clinic from public.foods where id = new.food_id;
      if not coalesce(v_food_exists, false) then raise exception 'Alimento inexistente'; end if;
      if v_food_clinic is not null and v_food_clinic <> v_clinic then
        raise exception 'El alimento no pertenece a esta consulta';
      end if;
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger diet_plan_meals_guard before insert or update or delete on public.diet_plan_meals
  for each row execute function private.diet_plan_children_guard();
create trigger diet_plan_items_guard before insert or update or delete on public.diet_plan_items
  for each row execute function private.diet_plan_children_guard();

revoke execute on function private.diet_plans_status_guard(), private.diet_plan_children_guard() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.diet_plans enable row level security;
alter table public.diet_plan_meals enable row level security;
alter table public.diet_plan_items enable row level security;
revoke all on public.diet_plans, public.diet_plan_meals, public.diet_plan_items from anon;

create policy diet_plans_staff_all on public.diet_plans for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy diet_plan_meals_staff_all on public.diet_plan_meals for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy diet_plan_items_staff_all on public.diet_plan_items for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

-- Paciente: solo planes aprobados propios (y su contenido).
create or replace function private.is_my_approved_plan(p_plan uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.diet_plans d
    where d.id = p_plan and d.status = 'aprobado' and d.patient_id = private.current_patient_id()
  )
$$;
revoke execute on function private.is_my_approved_plan(uuid) from public, anon;
grant execute on function private.is_my_approved_plan(uuid) to authenticated;

create policy diet_plans_self_select on public.diet_plans for select to authenticated
  using (status = 'aprobado' and patient_id = private.current_patient_id());
create policy diet_plan_meals_self_select on public.diet_plan_meals for select to authenticated
  using (private.is_my_approved_plan(plan_id));
create policy diet_plan_items_self_select on public.diet_plan_items for select to authenticated
  using (private.is_my_approved_plan(plan_id));
-- El paciente puede leer los alimentos que aparecen en sus planes aprobados.
create policy foods_patient_plan_select on public.foods for select to authenticated
  using (exists (
    select 1 from public.diet_plan_items i
    where i.food_id = foods.id and private.is_my_approved_plan(i.plan_id)
  ));

-- -----------------------------------------------------------------------------
-- Guardado atómico del contenido de un plan en borrador (RLS del usuario).
-- p_meals: [{day_index, slot, meal_time, title, recipe_id, target_kcal,
--            items: [{food_id, grams, note}]}]
-- -----------------------------------------------------------------------------
create or replace function public.save_diet_plan_content(p_plan uuid, p_meals jsonb, p_recommendations jsonb default null)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  m jsonb;
  v_meal uuid;
  v_pos int := 0;
begin
  if not exists (select 1 from public.diet_plans where id = p_plan) then
    raise exception 'Plan no encontrado' using errcode = 'P0002';
  end if;
  if p_recommendations is not null then
    update public.diet_plans set recommendations = p_recommendations where id = p_plan;
  end if;
  delete from public.diet_plan_meals where plan_id = p_plan;
  for m in select * from jsonb_array_elements(p_meals) loop
    insert into public.diet_plan_meals (plan_id, clinic_id, day_index, slot, meal_time, title, recipe_id, target_kcal, position)
    values (p_plan, '00000000-0000-0000-0000-000000000000', (m ->> 'day_index')::smallint, m ->> 'slot',
            nullif(m ->> 'meal_time', '')::time, nullif(m ->> 'title', ''), nullif(m ->> 'recipe_id', '')::uuid,
            nullif(m ->> 'target_kcal', '')::numeric, v_pos)
    returning id into v_meal;
    v_pos := v_pos + 1;
    insert into public.diet_plan_items (meal_id, plan_id, clinic_id, food_id, grams, note, position)
    select v_meal, p_plan, '00000000-0000-0000-0000-000000000000', (i ->> 'food_id')::uuid, (i ->> 'grams')::numeric,
           nullif(i ->> 'note', ''), (ord - 1)::smallint
    from jsonb_array_elements(coalesce(m -> 'items', '[]'::jsonb)) with ordinality as t(i, ord);
  end loop;
end $$;
revoke execute on function public.save_diet_plan_content(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_diet_plan_content(uuid, jsonb, jsonb) to authenticated;
