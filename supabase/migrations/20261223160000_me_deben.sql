-- "Me deben": plata que la persona prestó y lo que le van devolviendo.
-- No son gastos ni ingresos: solo mueven la plata disponible.
create table public.prestamos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  persona        text not null check (char_length(persona) between 1 and 80),
  concepto       text not null default '' check (char_length(concepto) <= 200),
  monto          bigint not null check (monto > 0 and monto < 1000000000000),
  fecha          date not null check (fecha between '2000-01-01' and '2100-12-31'),
  fecha_pago     date check (fecha_pago between '2000-01-01' and '2100-12-31'),
  descuenta      boolean not null default true,
  borrado_en     timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (id, user_id)
);
comment on column public.prestamos.descuenta is 'true: la plata salió de lo disponible al prestarla. false: ya no estaba contada (préstamo viejo o ya anotado como gasto).';
create index prestamos_usuario on public.prestamos (user_id);

create table public.abonos_prestamo (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  prestamo_id    uuid not null,
  monto          bigint not null check (monto > 0 and monto < 1000000000000),
  fecha          date not null check (fecha between '2000-01-01' and '2100-12-31'),
  borrado_en     timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (prestamo_id, user_id) references public.prestamos (id, user_id)
);
create index abonos_prestamo_usuario on public.abonos_prestamo (user_id);
create index abonos_prestamo_prestamo on public.abonos_prestamo (prestamo_id, user_id);

do $$
declare t text;
begin
  foreach t in array array['prestamos','abonos_prestamo'] loop
    execute format('create trigger tocar_actualizado before update on public.%I for each row execute function public.tocar_actualizado()', t);
    execute format('create trigger historial after insert or update or delete on public.%I for each row execute function public.registrar_historial()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "ver lo propio" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "crear lo propio" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "editar lo propio" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- La eliminación de cuenta también borra estas tablas.
create or replace function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'Debes iniciar sesión'; end if;
  delete from public.abonos_prestamo       where user_id = u;
  delete from public.prestamos             where user_id = u;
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
