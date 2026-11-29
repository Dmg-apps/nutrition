-- =============================================================================
-- NutriLife · Base de alimentos y recetario (Fase 5)
--
--  * foods: catálogo base común (clinic_id NULL, fuente oficial, solo lectura)
--    + alimentos propios de cada consulta (clinic_id = consulta).
--  * recipes / recipe_ingredients: recetario privado de cada consulta.
--  * Los valores nutricionales de una receta NO se guardan: se calculan
--    siempre a partir de los alimentos (una sola fuente de verdad).
-- =============================================================================

create type public.food_origin as enum ('vegetal', 'lacteo', 'huevo', 'pescado', 'marisco', 'carne', 'miel');

create table public.foods (
  id            uuid primary key default gen_random_uuid(),
  clinic_id     uuid references public.clinics (id) on delete cascade,  -- NULL = catálogo base
  name          text not null check (char_length(name) between 2 and 120),
  category      text not null check (category in (
                  'cereales','tuberculos','legumbres','proteina_vegetal','verduras','frutas','frutos_secos',
                  'lacteos','bebidas_vegetales','huevos','carnes','pescados','grasas','azucares','bebidas',
                  'condimentos','suplementos','otros')),
  origin        public.food_origin not null default 'vegetal',
  source        text not null default 'propio' check (source in ('usda_sr28', 'propio')),
  source_code   text,
  -- Por 100 g de porción comestible. Hidratos = DISPONIBLES (sin fibra), criterio UE.
  kcal          numeric(6,1) not null check (kcal between 0 and 950),
  protein_g     numeric(5,2) not null check (protein_g between 0 and 100),
  carbs_g       numeric(5,2) not null check (carbs_g between 0 and 100),
  sugars_g      numeric(5,2) check (sugars_g between 0 and 100),
  fat_g         numeric(5,2) not null check (fat_g between 0 and 100),
  sat_fat_g     numeric(5,2) check (sat_fat_g between 0 and 100),
  fiber_g       numeric(5,2) not null default 0 check (fiber_g between 0 and 100),
  salt_g        numeric(6,3) check (salt_g between 0 and 100),
  micros        jsonb not null default '{}'::jsonb,   -- mg/µg por 100 g (calcio, hierro, vit. C…)
  allergens     text[] not null default '{}',
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint foods_base_source check (clinic_id is not null or source = 'usda_sr28'),
  constraint foods_source_code_unique unique nulls not distinct (clinic_id, source, source_code)
);
create index foods_clinic_idx on public.foods (clinic_id);
create index foods_name_idx on public.foods using gin (to_tsvector('spanish', name));
create index foods_name_trgm_like on public.foods (lower(name) text_pattern_ops);

create table public.recipes (
  id            uuid primary key default gen_random_uuid(),
  clinic_id     uuid not null references public.clinics (id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 140),
  meal_types    text[] not null default '{}'
                check (meal_types <@ array['desayuno','almuerzo','comida','merienda','cena','snack']::text[]),
  servings      smallint not null default 1 check (servings between 1 and 50),
  prep_minutes  smallint check (prep_minutes between 0 and 1440),
  instructions  text check (char_length(instructions) <= 20000),
  tags          text[] not null default '{}',
  notes         text,
  photo_path    text,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index recipes_clinic_idx on public.recipes (clinic_id, name);

create table public.recipe_ingredients (
  id          uuid primary key default gen_random_uuid(),
  recipe_id   uuid not null references public.recipes (id) on delete cascade,
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  food_id     uuid not null references public.foods (id) on delete restrict,
  grams       numeric(7,1) not null check (grams > 0 and grams <= 5000),
  note        text check (char_length(note) <= 120),   -- "1 cucharada", "en dados"…
  position    smallint not null default 0
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, position);
create index recipe_ingredients_food_idx on public.recipe_ingredients (food_id);

-- -----------------------------------------------------------------------------
-- Triggers de propiedad
-- -----------------------------------------------------------------------------
create trigger foods_touch before update on public.foods
  for each row execute function private.touch_updated_at();
create trigger recipes_touch before update on public.recipes
  for each row execute function private.touch_updated_at();

-- Alimentos y recetas creados por usuarios: siempre en su consulta.
create or replace function private.set_clinic_ownership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.clinic_id := private.current_clinic_id();
    new.created_by := auth.uid();
    if tg_table_name = 'foods' then
      new.source := 'propio';
      new.source_code := null;
    end if;
  elsif tg_op = 'UPDATE' and new.clinic_id is distinct from old.clinic_id then
    raise exception 'No se puede cambiar la consulta de un registro';
  end if;
  return new;
end $$;

create trigger foods_ownership before insert or update on public.foods
  for each row execute function private.set_clinic_ownership();
create trigger recipes_ownership before insert or update on public.recipes
  for each row execute function private.set_clinic_ownership();

-- Ingredientes: consulta de la receta, y el alimento debe ser visible para ella.
create or replace function private.recipe_ingredient_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_clinic uuid;
  v_food_clinic uuid;
  v_food_exists boolean;
begin
  select clinic_id into v_clinic from public.recipes where id = new.recipe_id;
  if v_clinic is null then raise exception 'Receta inexistente'; end if;
  select true, clinic_id into v_food_exists, v_food_clinic from public.foods where id = new.food_id;
  if not coalesce(v_food_exists, false) then raise exception 'Alimento inexistente'; end if;
  if v_food_clinic is not null and v_food_clinic <> v_clinic then
    raise exception 'El alimento no pertenece a esta consulta';
  end if;
  new.clinic_id := v_clinic;
  return new;
end $$;

create trigger recipe_ingredients_guard before insert or update on public.recipe_ingredients
  for each row execute function private.recipe_ingredient_guard();

revoke execute on function private.set_clinic_ownership(), private.recipe_ingredient_guard()
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.foods enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
revoke all on public.foods, public.recipes, public.recipe_ingredients from anon;

-- Catálogo base: lo leen los profesionales; nadie lo modifica desde la app.
create policy foods_select on public.foods for select to authenticated
  using (private.is_nutritionist() and (clinic_id is null or clinic_id = private.current_clinic_id()));
create policy foods_insert on public.foods for insert to authenticated
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy foods_update on public.foods for update to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy foods_delete on public.foods for delete to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id());

create policy recipes_staff_all on public.recipes for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

create policy recipe_ingredients_staff_all on public.recipe_ingredients for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

-- -----------------------------------------------------------------------------
-- Fotos de recetas: bucket privado, una carpeta por consulta.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('recipe-photos', 'recipe-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy recipe_photos_rw on storage.objects for all to authenticated
        using (bucket_id = 'recipe-photos' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
        with check (bucket_id = 'recipe-photos' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- Guardado atómico de una receta con sus ingredientes (crea o actualiza).
-- SECURITY INVOKER: todas las operaciones pasan por RLS del usuario.
-- -----------------------------------------------------------------------------
create or replace function public.save_recipe(p_recipe jsonb, p_ingredients jsonb, p_id uuid default null)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  if v_id is null then
    insert into public.recipes (clinic_id, name, meal_types, servings, prep_minutes, instructions, tags, notes)
    values (
      '00000000-0000-0000-0000-000000000000', -- lo sustituye el trigger por la consulta del usuario
      p_recipe ->> 'name',
      coalesce(array(select jsonb_array_elements_text(p_recipe -> 'meal_types')), '{}'),
      coalesce((p_recipe ->> 'servings')::smallint, 1),
      (p_recipe ->> 'prep_minutes')::smallint,
      p_recipe ->> 'instructions',
      coalesce(array(select jsonb_array_elements_text(p_recipe -> 'tags')), '{}'),
      p_recipe ->> 'notes'
    )
    returning id into v_id;
  else
    update public.recipes set
      name = p_recipe ->> 'name',
      meal_types = coalesce(array(select jsonb_array_elements_text(p_recipe -> 'meal_types')), '{}'),
      servings = coalesce((p_recipe ->> 'servings')::smallint, 1),
      prep_minutes = (p_recipe ->> 'prep_minutes')::smallint,
      instructions = p_recipe ->> 'instructions',
      tags = coalesce(array(select jsonb_array_elements_text(p_recipe -> 'tags')), '{}'),
      notes = p_recipe ->> 'notes'
    where id = v_id;
    if not found then
      raise exception 'Receta no encontrada' using errcode = 'P0002';
    end if;
    delete from public.recipe_ingredients where recipe_id = v_id;
  end if;

  insert into public.recipe_ingredients (recipe_id, clinic_id, food_id, grams, note, position)
  select v_id, '00000000-0000-0000-0000-000000000000', (i ->> 'food_id')::uuid, (i ->> 'grams')::numeric,
         nullif(i ->> 'note', ''), (ord - 1)::smallint
  from jsonb_array_elements(p_ingredients) with ordinality as t(i, ord);

  return v_id;
end $$;

revoke execute on function public.save_recipe(jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_recipe(jsonb, jsonb, uuid) to authenticated;
