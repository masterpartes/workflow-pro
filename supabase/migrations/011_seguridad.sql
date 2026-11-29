-- 011_seguridad.sql  ·  29-nov-2026
-- Cierra la base a la clave publica (anon). Quedan:
--   authenticated (dashboard con login) -> todo
--   service_role  (MCP, .env local)     -> todo
--   anon (userscript y latido del bot)  -> solo las 4 tablas de trabajos
-- ANTES de correr: usuarios creados, registro publico APAGADO, service_role en .env.
-- Correr DESPUES de 009. Todo o nada (una transaccion).

begin;

-- 1. Borrar las policies actuales de public y activar RLS en todas las tablas
do $$
declare r record;
begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
    execute format('create policy auth_all on public.%I for all to authenticated using (true) with check (true)', r.tablename);
  end loop;
  -- las vistas deben respetar RLS de quien consulta
  for r in select viewname from pg_views where schemaname = 'public' loop
    execute format('alter view public.%I set (security_invoker = true)', r.viewname);
  end loop;
end $$;

-- 2. Permisos
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- 3. Lo unico que sigue abierto a anon: las colas de los workers
create policy anon_jobs on public.avk_job        for all to anon using (true) with check (true);
create policy anon_jobs on public.avk_worker     for all to anon using (true) with check (true);
create policy anon_jobs on public.catalog_job    for all to anon using (true) with check (true);
create policy anon_jobs on public.catalog_worker for all to anon using (true) with check (true);
grant select, insert, update on public.avk_job, public.catalog_job    to anon;
grant select, update         on public.avk_worker, public.catalog_worker to anon;
grant usage, select on sequence public.avk_job_id_seq, public.catalog_job_id_seq to anon;

-- 4. Archivos: subir y listar solo con login
drop policy if exists "anon_upload"       on storage.objects;
drop policy if exists "anon_read"         on storage.objects;
drop policy if exists "documentos_insert" on storage.objects;
drop policy if exists "documentos_read"   on storage.objects;
drop policy if exists "auth_files"        on storage.objects;
create policy "auth_files" on storage.objects for all to authenticated
  using (bucket_id in ('uploads','documentos'))
  with check (bucket_id in ('uploads','documentos'));

notify pgrst, 'reload schema';
commit;

-- Verificacion: deben salir solo avk_job, avk_worker, catalog_job, catalog_worker
select distinct table_name from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public' order by 1;
