-- Marcar como revisadas las acciones de los pacientes que aparecen en el inicio.
alter table public.measurements add column if not exists reviewed_at timestamptz;
alter table public.consents add column if not exists acknowledged_at timestamptz;
-- Las mediciones hechas en consulta no necesitan revisión.
update public.measurements set reviewed_at = created_at where source = 'nutritionist' and reviewed_at is null;
create index if not exists measurements_pending_review_idx on public.measurements (clinic_id) where source = 'patient' and reviewed_at is null;
