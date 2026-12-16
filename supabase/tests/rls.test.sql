-- Tests de aislamiento (RLS) con pgTAP.
-- Ejecutar: npm run test:db   (requiere Supabase local en marcha)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(58);

-- ---------------------------------------------------------------------------
-- Datos: dos consultas, dos profesionales, dos pacientes con portal.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'nutri-a@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'nutri-b@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'paciente-a@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'paciente-a2@test.local', 'authenticated', 'authenticated');

insert into public.clinics (id, name) values
  ('10000000-0000-0000-0000-00000000000a', 'Consulta A'),
  ('10000000-0000-0000-0000-00000000000b', 'Consulta B');

insert into public.profiles (id, clinic_id, role, full_name) values
  ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'nutritionist', 'Nutri A'),
  ('00000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-00000000000b', 'nutritionist', 'Nutri B'),
  ('00000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-00000000000a', 'patient', 'Paciente A'),
  ('00000000-0000-0000-0000-0000000000a3', '10000000-0000-0000-0000-00000000000a', 'patient', 'Paciente A2');

insert into public.patients (id, clinic_id, user_id, first_name, last_name, birth_date, sex) values
  ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000a2', 'Lucía', 'Prueba', '1990-01-01', 'female'),
  ('20000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-00000000000a',
   '00000000-0000-0000-0000-0000000000a3', 'Marcos', 'Prueba', '1985-01-01', 'male'),
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-00000000000b',
   null, 'Ana', 'OtraConsulta', '1980-01-01', 'female');

insert into public.consultation_notes (patient_id, content) values
  ('20000000-0000-0000-0000-0000000000a1', 'Nota interna confidencial');
insert into public.measurements (patient_id, weight_kg, height_cm) values
  ('20000000-0000-0000-0000-0000000000a1', 60, 165),
  ('20000000-0000-0000-0000-0000000000a2', 82, 178);

-- Helper para suplantar usuarios
create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------------------------------------------------------------------------
-- Anónimo
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select count(*) from public.patients $$, '42501', null, 'anon no puede leer pacientes');
reset role;

-- ---------------------------------------------------------------------------
-- Profesional A
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.patients), 2, 'Nutri A ve solo sus 2 pacientes');
select is((select count(*)::int from public.patients where clinic_id = '10000000-0000-0000-0000-00000000000b'), 0,
  'Nutri A no ve pacientes de B');
select is((select count(*)::int from public.consultation_notes), 1, 'Nutri A ve sus notas');
select is((select count(*)::int from public.clinics), 1, 'Nutri A ve solo su consulta');

-- clinic_id lo fija el servidor aunque el cliente intente otro
insert into public.patients (first_name, last_name, birth_date, sex, clinic_id)
values ('Intruso', 'Test', '1999-01-01', 'male', '10000000-0000-0000-0000-00000000000b');
select is((select clinic_id from public.patients where first_name = 'Intruso'),
  '10000000-0000-0000-0000-00000000000a'::uuid, 'clinic_id forzado a la consulta del profesional');

select throws_ok($$ update public.patients set clinic_id = '10000000-0000-0000-0000-00000000000b'
  where id = '20000000-0000-0000-0000-0000000000a1' $$, 'P0001', null, 'clinic_id inmutable');

select throws_ok($$ update public.patients set user_id = '00000000-0000-0000-0000-0000000000a1'
  where id = '20000000-0000-0000-0000-0000000000a1' $$, 'P0001', null,
  'el profesional no puede reasignar la cuenta del portal desde el cliente');

-- No puede insertar mediciones para pacientes de otra consulta
select throws_ok($$ insert into public.measurements (patient_id, weight_kg)
  values ('20000000-0000-0000-0000-0000000000b1', 70) $$, '42501', null,
  'Nutri A no puede medir a pacientes de B');

-- Auditoría generada y no modificable
select ok((select count(*) from public.audit_log where table_name = 'patients') > 0, 'auditoría registrada');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'auditoría no borrable');

select results_eq($$ select bmi from public.measurements where patient_id = '20000000-0000-0000-0000-0000000000a1' $$,
  $$ values (22.0::numeric(4,1)) $$, 'IMC calculado en BD');

reset role;

-- ---------------------------------------------------------------------------
-- Profesional B
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.patients), 1, 'Nutri B ve solo su paciente');
select is((select count(*)::int from public.consultation_notes), 0, 'Nutri B no ve notas de A');
select is((select count(*)::int from public.audit_log where clinic_id <> '10000000-0000-0000-0000-00000000000b'), 0,
  'Nutri B no ve auditoría de A');
update public.patients set first_name = 'Hackeado' where id = '20000000-0000-0000-0000-0000000000a1';
reset role;
select is((select first_name from public.patients where id = '20000000-0000-0000-0000-0000000000a1'),
  'Lucía', 'Nutri B no puede modificar pacientes de A');

-- ---------------------------------------------------------------------------
-- Paciente A (portal)
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.patients), 1, 'el paciente solo ve su ficha');
select is((select count(*)::int from public.measurements), 1, 'el paciente solo ve sus mediciones');
select is((select count(*)::int from public.consultation_notes), 0, 'el paciente NO ve notas internas');
select is((select count(*)::int from public.profiles), 1, 'el paciente solo ve su perfil');

select throws_ok($$ insert into public.measurements (patient_id, weight_kg)
  values ('20000000-0000-0000-0000-0000000000a1', 60) $$, '42501', null,
  'sin permiso del profesional el paciente no registra mediciones');
reset role;
update public.patients set self_measurement = 'semanal' where id = '20000000-0000-0000-0000-0000000000a1';
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');

insert into public.measurements (patient_id, weight_kg, source)
values ('20000000-0000-0000-0000-0000000000a1', 59.5, 'nutritionist');
select is((select source::text from public.measurements where weight_kg = 59.5), 'patient',
  'las mediciones del paciente se marcan siempre como suyas');

select throws_ok($$ insert into public.measurements (patient_id, weight_kg)
  values ('20000000-0000-0000-0000-0000000000a2', 70) $$, '42501', null,
  'el paciente no puede registrar datos de otro paciente');
select throws_ok($$ insert into public.measurements (patient_id, weight_kg)
  values ('20000000-0000-0000-0000-0000000000a1', 59) $$, '42501', null,
  'con frecuencia semanal no puede volver a registrar hasta pasados 7 días');
select is((select next_date from public.portal_measurement_status()), current_date + 7, 'el portal indica la próxima fecha disponible');

-- Preferencias declaradas por el paciente
insert into public.patient_preferences (patient_id, allergies, likes, dislikes)
values ('20000000-0000-0000-0000-0000000000a1', '{cacahuete}', '{salmón,avena}', '{coliflor}');
select is((select clinic_id from public.patient_preferences where patient_id = '20000000-0000-0000-0000-0000000000a1'), '10000000-0000-0000-0000-00000000000a'::uuid,
  'las preferencias se asignan a la consulta del paciente');
select throws_ok($$ insert into public.patient_preferences (patient_id) values ('20000000-0000-0000-0000-0000000000a2') $$,
  '42501', null, 'el paciente no puede declarar preferencias de otro');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.patient_preferences set allergies = '{}', reviewed_at = now() where patient_id = '20000000-0000-0000-0000-0000000000a1';
reset role;
select is((select allergies from public.patient_preferences where patient_id = '20000000-0000-0000-0000-0000000000a1'), '{cacahuete}'::text[],
  'el profesional no puede borrar lo que declara el paciente');
select ok((select reviewed_at is not null from public.patient_preferences where patient_id = '20000000-0000-0000-0000-0000000000a1'), 'el profesional puede marcarlas como revisadas');

update public.patients set portal_show_progress = false where id = '20000000-0000-0000-0000-0000000000a1';
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.measurements), 0, 'si el profesional oculta la evolución, el paciente no ve sus mediciones');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.patient_preferences), 0, 'Nutri B no ve preferencias de pacientes de A');
reset role;
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');

update public.patients set first_name = 'Cambiado' where id = '20000000-0000-0000-0000-0000000000a1';
select throws_ok($$ insert into public.patients (first_name, last_name, birth_date, sex)
  values ('X', 'Y', '2000-01-01', 'male') $$, '42501', null, 'el paciente no puede crear pacientes');
reset role;
select is((select first_name from public.patients where id = '20000000-0000-0000-0000-0000000000a1'),
  'Lucía', 'el paciente no puede editar su ficha clínica');


-- ---------------------------------------------------------------------------
-- Recetario y alimentos
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into public.foods (id, name, category, kcal, protein_g, carbs_g, fat_g, clinic_id, source)
values ('30000000-0000-0000-0000-0000000000a1', 'Alimento privado A', 'otros', 100, 10, 10, 2, '10000000-0000-0000-0000-00000000000b', 'usda_sr28');
select is((select clinic_id from public.foods where name = 'Alimento privado A'),
  '10000000-0000-0000-0000-00000000000a'::uuid, 'alimento propio forzado a la consulta del profesional');
select is((select source from public.foods where name = 'Alimento privado A'), 'propio', 'un alimento creado nunca se marca como oficial');
select lives_ok($$insert into public.foods (name, category, kcal, protein_g, carbs_g, fat_g) values ('Segundo alimento A', 'otros', 50, 2, 8, 1)$$,
  'una consulta puede tener varios alimentos propios');
insert into public.recipes (name) values ('Receta privada A');
insert into public.recipe_ingredients (recipe_id, food_id, grams)
select r.id, f.id, 120 from public.recipes r, public.foods f where r.name = 'Receta privada A' and f.name = 'Alimento privado A';
update public.foods set kcal = 123.4 where clinic_id is null and source_code = '04053';
reset role;
select is((select kcal from public.foods where clinic_id is null and source_code = '04053'), 884.0::numeric(6,1), 'el catálogo base no se puede modificar');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.foods where name = 'Alimento privado A'), 0, 'Nutri B no ve alimentos propios de A');
select is((select count(*)::int from public.recipes), 0, 'Nutri B no ve recetas de A');
insert into public.recipes (name) values ('Receta B');
select throws_ok($$ insert into public.recipe_ingredients (recipe_id, food_id, grams)
  select id, '30000000-0000-0000-0000-0000000000a1', 50 from public.recipes where name = 'Receta B' $$,
  'P0001', 'El alimento no pertenece a esta consulta', 'Nutri B no puede usar alimentos privados de A aunque conozca su id');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.recipes), 0, 'el paciente no ve el recetario');
select is((select count(*)::int from public.foods), 0, 'el paciente no ve la base de alimentos');
reset role;

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into public.appointments (patient_id, starts_at, duration_min, notes)
values ('20000000-0000-0000-0000-0000000000a1', '2030-01-10 10:00+01', 45, 'Nota interna de cita');
select is((select ends_at from public.appointments where notes = 'Nota interna de cita'),
  '2030-01-10 10:45+01'::timestamptz, 'fin de la cita calculado por el servidor');
select throws_ok($$ insert into public.appointments (patient_id, starts_at, duration_min)
  values ('20000000-0000-0000-0000-0000000000a2', '2030-01-10 10:30+01', 30) $$,
  '23P01', null, 'no se pueden solapar dos citas activas');
update public.appointments set status = 'cancelada' where notes = 'Nota interna de cita';
insert into public.appointments (patient_id, starts_at, duration_min, notes)
values ('20000000-0000-0000-0000-0000000000a2', '2030-01-10 10:30+01', 30, 'Tras cancelar');
select is((select count(*)::int from public.appointments where notes = 'Tras cancelar'), 1,
  'una cita cancelada libera el hueco');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.appointments), 0, 'Nutri B no ve la agenda de A');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.appointments), 0, 'el paciente no lee la tabla de citas (ni sus notas)');
select is((select count(*)::int from public.portal_appointments()), 1, 'el paciente ve sus citas por el portal, sin notas');
reset role;

-- ---------------------------------------------------------------------------
-- Planes nutricionales
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into public.diet_plans (id, patient_id, title, days, meals_per_day)
values ('40000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'Plan prueba', 1, 3);
select throws_ok($$ insert into public.diet_plans (patient_id, title, days, meals_per_day, status)
  values ('20000000-0000-0000-0000-0000000000a1', 'Plan aprobado directo', 1, 3, 'aprobado') $$,
  'P0001', null, 'un plan no puede nacer aprobado (la IA nunca aprueba)');
select public.save_diet_plan_content('40000000-0000-0000-0000-0000000000a1',
  jsonb_build_array(jsonb_build_object('day_index', 0, 'slot', 'desayuno', 'meal_time', '08:00',
    'items', jsonb_build_array(jsonb_build_object('food_id', (select id from public.foods where source_code = '20038'), 'grams', 50)))));
select is((select count(*)::int from public.diet_plan_items where plan_id = '40000000-0000-0000-0000-0000000000a1'), 1,
  'contenido del plan guardado de forma atómica');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.diet_plans), 0, 'el paciente no ve planes en borrador');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.diet_plans set status = 'aprobado' where id = '40000000-0000-0000-0000-0000000000a1';
select is((select approved_by from public.diet_plans where id = '40000000-0000-0000-0000-0000000000a1'),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'la aprobación registra quién aprueba');
select throws_ok($$ update public.diet_plan_items set grams = 80 where plan_id = '40000000-0000-0000-0000-0000000000a1' $$,
  'P0001', null, 'un plan aprobado no se puede modificar');
select throws_ok($$ update public.diet_plans set status = 'borrador' where id = '40000000-0000-0000-0000-0000000000a1' $$,
  'P0001', null, 'un plan aprobado no vuelve a borrador');
reset role;

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.diet_plan_items), 1, 'el paciente ve su plan aprobado');
select is((select count(*)::int from public.foods), 1, 'el paciente solo ve los alimentos de su plan');
reset role;

-- Catálogo base: solo USDA SR28 y Ciqual pueden ir sin consulta.
select ok((select count(*) > 0 from public.foods where clinic_id is null and source = 'ciqual'), 'el catálogo base incluye alimentos Ciqual');
select is((select pg_get_constraintdef(oid) from pg_constraint where conname = 'foods_base_source'),
  'CHECK (((clinic_id IS NOT NULL) OR (source = ANY (ARRAY[''usda_sr28''::text, ''ciqual''::text]))))',
  'sin consulta solo puede haber alimentos de USDA o Ciqual');

select * from finish();
rollback;
