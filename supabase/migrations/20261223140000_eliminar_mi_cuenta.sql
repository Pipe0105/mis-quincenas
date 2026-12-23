-- Permite que cada persona elimine su propia cuenta de verdad (requisito de Google Play).
-- Las fotos se borran antes desde la app, con la API de Storage.
-- El orden importa: primero lo que depende de otras tablas, y el historial después de los
-- datos, porque cada borrado escribe una línea en él.
create or replace function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'Debes iniciar sesión'; end if;
  delete from public.movimientos           where user_id = u;
  delete from public.operaciones_inversion where user_id = u;
  delete from public.inversiones           where user_id = u;
  delete from public.categorias            where user_id = u;
  delete from public.deudas                where user_id = u;
  delete from public.metas                 where user_id = u;
  delete from public.cuentas               where user_id = u;
  delete from public.perfiles              where user_id = u;
  delete from public.historial             where user_id = u;
  delete from auth.users                   where id = u;
end $$;
revoke execute on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;
