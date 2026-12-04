-- =============================================================================
-- NutriLife · Frecuencia de revisión del paciente y planes de hasta 1 mes
-- =============================================================================
alter table public.patients
  add column if not exists follow_up_frequency text
    check (follow_up_frequency in ('semanal', 'quincenal', 'mensual'));

alter table public.diet_plans drop constraint if exists diet_plans_days_check;
alter table public.diet_plans add constraint diet_plans_days_check check (days between 1 and 31);

alter table public.diet_plan_meals drop constraint if exists diet_plan_meals_day_index_check;
alter table public.diet_plan_meals add constraint diet_plan_meals_day_index_check check (day_index between 0 and 30);
