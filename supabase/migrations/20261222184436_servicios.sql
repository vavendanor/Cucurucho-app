-- Partes que dependen de los servicios de Supabase: reloj, llamadas HTTP, tiempo real y fotos.

create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule('avisos-cada-minuto', '* * * * *', 'select private.tick()');
select cron.schedule('limpiar-historial-cron', '17 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

alter publication supabase_realtime add table public.items, public.canjes, public.avisos;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, '{image/jpeg,image/png,image/webp}');

-- Ruta: <familia>/<niño>/<archivo>
create policy fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = (select private.mi_familia())::text
    or (storage.foldername(name))[2] = (select private.mi_nino())::text));
create policy fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select private.familia_de_nino())::text
    and (storage.foldername(name))[2] = (select private.mi_nino())::text);
