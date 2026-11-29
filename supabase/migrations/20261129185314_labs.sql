-- =============================================================================
-- NutriLife · Analíticas y documentos clínicos (Fase 4)
--
--  * El documento se guarda en un bucket privado (solo el profesional).
--  * La IA EXTRAE datos; el estado (bajo/normal/alto) lo calcula la aplicación
--    a partir del rango del laboratorio; la INTERPRETACIÓN es un paso aparte,
--    sobre datos ya confirmados por el profesional.
--  * Solo los resultados confirmados se usan en el generador de dietas.
-- =============================================================================
create table public.lab_reports (
  id              uuid primary key default gen_random_uuid(),
  clinic_id       uuid not null references public.clinics (id) on delete cascade,
  patient_id      uuid not null references public.patients (id) on delete cascade,
  file_path       text not null,
  file_name       text not null check (char_length(file_name) <= 200),
  mime_type       text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes      integer not null check (size_bytes between 1 and 10485760),
  doc_type        text not null default 'analitica_sangre'
                  check (doc_type in ('analitica_sangre','analitica_orina','informe_medico','otro')),
  report_date     date,
  lab_name        text check (char_length(lab_name) <= 200),
  status          text not null default 'subido'
                  check (status in ('subido','extraido','confirmado','error')),
  error_message   text,
  ai_model        text,
  interpretation  jsonb,               -- {resumen, puntos[], a_valorar[]} generado por IA sobre datos confirmados
  interpreted_at  timestamptz,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  confirmed_at    timestamptz,
  confirmed_by    uuid references auth.users (id) on delete set null
);
create index lab_reports_patient_idx on public.lab_reports (patient_id, created_at desc);

create table public.lab_results (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.lab_reports (id) on delete cascade,
  clinic_id   uuid not null references public.clinics (id) on delete cascade,
  patient_id  uuid not null references public.patients (id) on delete cascade,
  biomarker   text not null check (char_length(biomarker) between 1 and 120),
  value_num   numeric,
  value_text  text check (char_length(value_text) <= 80),
  unit        text check (char_length(unit) <= 40),
  ref_low     numeric,
  ref_high    numeric,
  ref_text    text check (char_length(ref_text) <= 80),
  status      text not null default 'sin_rango' check (status in ('bajo','normal','alto','sin_rango')),
  ai_comment  text check (char_length(ai_comment) <= 600),
  source_page smallint,
  edited      boolean not null default false,
  position    smallint not null default 0,
  created_by  uuid references auth.users (id) on delete set null
);
create index lab_results_report_idx on public.lab_results (report_id, position);
create index lab_results_patient_idx on public.lab_results (patient_id, biomarker);

create trigger lab_reports_touch before update on public.lab_reports
  for each row execute function private.touch_updated_at();
create trigger lab_reports_ownership before insert or update on public.lab_reports
  for each row execute function private.child_set_ownership();
create trigger lab_results_ownership before insert or update on public.lab_results
  for each row execute function private.child_set_ownership();
create trigger audit_lab_reports after insert or update or delete on public.lab_reports
  for each row execute function private.audit_row_change();

-- Los resultados deben pertenecer al mismo paciente que su informe.
create or replace function private.lab_results_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_patient uuid;
begin
  select patient_id into v_patient from public.lab_reports where id = new.report_id;
  if v_patient is null or v_patient <> new.patient_id then
    raise exception 'El resultado no corresponde al paciente del informe';
  end if;
  return new;
end $$;
create trigger lab_results_guard before insert or update on public.lab_results
  for each row execute function private.lab_results_guard();
revoke execute on function private.lab_results_guard() from public, anon, authenticated;

alter table public.lab_reports enable row level security;
alter table public.lab_results enable row level security;
revoke all on public.lab_reports, public.lab_results from anon;

create policy lab_reports_staff_all on public.lab_reports for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());
create policy lab_results_staff_all on public.lab_results for all to authenticated
  using (private.is_nutritionist() and clinic_id = private.current_clinic_id())
  with check (private.is_nutritionist() and clinic_id = private.current_clinic_id());

-- Guardado atómico de resultados (confirmación o corrección).
create or replace function public.save_lab_results(p_report uuid, p_results jsonb, p_confirm boolean)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_patient uuid;
begin
  select patient_id into v_patient from public.lab_reports where id = p_report;
  if v_patient is null then raise exception 'Informe no encontrado' using errcode = 'P0002'; end if;
  delete from public.lab_results where report_id = p_report;
  insert into public.lab_results (report_id, clinic_id, patient_id, biomarker, value_num, value_text, unit, ref_low, ref_high,
                                  ref_text, status, ai_comment, source_page, edited, position)
  select p_report, '00000000-0000-0000-0000-000000000000', v_patient, r ->> 'biomarker',
         nullif(r ->> 'value_num', '')::numeric, nullif(r ->> 'value_text', ''), nullif(r ->> 'unit', ''),
         nullif(r ->> 'ref_low', '')::numeric, nullif(r ->> 'ref_high', '')::numeric, nullif(r ->> 'ref_text', ''),
         coalesce(r ->> 'status', 'sin_rango'), nullif(r ->> 'ai_comment', ''), nullif(r ->> 'source_page', '')::smallint,
         coalesce((r ->> 'edited')::boolean, false), (ord - 1)::smallint
  from jsonb_array_elements(p_results) with ordinality as t(r, ord);
  if p_confirm then
    update public.lab_reports set status = 'confirmado', confirmed_at = now(), confirmed_by = auth.uid() where id = p_report;
  end if;
end $$;
revoke execute on function public.save_lab_results(uuid, jsonb, boolean) from public, anon;
grant execute on function public.save_lab_results(uuid, jsonb, boolean) to authenticated;

-- Bucket privado de documentos clínicos: carpeta por consulta, solo profesionales.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('lab-documents', 'lab-documents', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
    on conflict (id) do nothing;
    execute $p$
      create policy lab_documents_rw on storage.objects for all to authenticated
        using (bucket_id = 'lab-documents' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
        with check (bucket_id = 'lab-documents' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
  end if;
end $$;
