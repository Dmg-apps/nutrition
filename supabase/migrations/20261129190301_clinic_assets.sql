-- Logo de la consulta para los informes PDF.
-- Lectura: cualquier usuario de la consulta (también pacientes, para sus PDF).
-- Escritura: solo profesionales de la consulta.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('clinic-assets', 'clinic-assets', false, 2097152, array['image/png','image/jpeg'])
    on conflict (id) do nothing;
    execute $p$
      create policy clinic_assets_read on storage.objects for select to authenticated
        using (bucket_id = 'clinic-assets' and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
    execute $p$
      create policy clinic_assets_write on storage.objects for insert to authenticated
        with check (bucket_id = 'clinic-assets' and private.is_nutritionist()
                    and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
    execute $p$
      create policy clinic_assets_update on storage.objects for update to authenticated
        using (bucket_id = 'clinic-assets' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
    execute $p$
      create policy clinic_assets_delete on storage.objects for delete to authenticated
        using (bucket_id = 'clinic-assets' and private.is_nutritionist()
               and (storage.foldername(name))[1] = private.current_clinic_id()::text)
    $p$;
  end if;
end $$;
