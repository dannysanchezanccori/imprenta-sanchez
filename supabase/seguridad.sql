-- ===========================================================================
-- IMPRENTA SANCHEZ — Solo los administradores pueden editar
-- ===========================================================================
-- Antes, cualquier usuario con sesión iniciada podía editar todo. Este archivo
-- limita la edición a las cuentas anotadas en la tabla public.admins.
--
-- CÓMO USARLO (Supabase > SQL Editor > New query):
--   1. Cambia TU_CORREO_DEL_PANEL por el correo con el que entras al panel.
--   2. Clic en Run.
-- Si el correo no existe se cancela todo y nada cambia. No borra datos y se
-- puede ejecutar más de una vez. No guardes tu correo real en este archivo:
-- el repositorio es público.
-- ===========================================================================

begin;

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

do $$
declare
  correo text := 'TU_CORREO_DEL_PANEL';
  regla record;
begin
  insert into public.admins (user_id)
  select id from auth.users where lower(email) = lower(trim(correo))
  on conflict do nothing;

  if not exists (
    select 1 from public.admins a join auth.users u on u.id = a.user_id
    where lower(u.email) = lower(trim(correo))
  ) then
    raise exception 'No existe un usuario con el correo "%". No se cambió nada.', correo;
  end if;

  -- Quita las reglas anteriores que daban acceso a cualquier usuario con sesión.
  for regla in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('site_settings', 'services', 'products', 'reviews')
      and 'authenticated' = any (roles)
  loop
    execute format('drop policy %I on public.%I', regla.policyname, regla.tablename);
  end loop;
end $$;

create policy site_settings_admin_all on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy services_admin_all on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy products_admin_all on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_all on public.reviews
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists imagenes_admin_insert on storage.objects;
create policy imagenes_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'imagenes' and public.is_admin());
drop policy if exists imagenes_admin_update on storage.objects;
create policy imagenes_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'imagenes' and public.is_admin())
  with check (bucket_id = 'imagenes' and public.is_admin());
drop policy if exists imagenes_admin_delete on storage.objects;
create policy imagenes_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'imagenes' and public.is_admin());

commit;

-- Resultado: cuántos administradores hay y cuántas cuentas existen en total.
select (select count(*) from public.admins) as administradores,
       (select count(*) from auth.users) as cuentas_totales;
