-- Modo avanzado: facturas electrónicas, topes de renta y patrimonio. Solo agrega; no cambia datos existentes.
alter table public.perfiles add column modo_avanzado boolean not null default false;
alter table public.movimientos add column factura jsonb check (factura is null or (jsonb_typeof(factura) = 'object' and pg_column_size(factura) < 2000));
comment on column public.movimientos.factura is 'Factura electrónica del gasto: cufe, numero, nit, vendedor, electronico (pagada con tarjeta o transferencia). Null si no tiene.';

create table public.bienes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre         text not null check (char_length(nombre) between 1 and 80),
  tipo           text not null default 'otro' check (tipo in ('vivienda','vehiculo','cuenta','inversion','otro')),
  valor          bigint not null default 0 check (valor >= 0 and valor < 1000000000000),
  borrado_en     timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index bienes_usuario on public.bienes (user_id);

-- Lo que la app no puede saber sola: lo de antes de usarla y los totales del banco.
create table public.renta_anual (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  anio             smallint not null check (anio between 2000 and 2100),
  ingresos_previos bigint not null default 0 check (ingresos_previos >= 0 and ingresos_previos < 1000000000000),
  compras_previas  bigint not null default 0 check (compras_previas >= 0 and compras_previas < 1000000000000),
  tarjeta          bigint check (tarjeta >= 0 and tarjeta < 1000000000000),
  consignaciones   bigint check (consignaciones >= 0 and consignaciones < 1000000000000),
  responsable_iva  boolean not null default false,
  borrado_en       timestamptz,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  unique (user_id, anio)
);

-- Una foto del patrimonio por mes, para ver cómo cambia.
create table public.patrimonio_mes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mes            date not null check (extract(day from mes) = 1),
  bruto          bigint not null default 0 check (bruto >= 0),
  deudas         bigint not null default 0 check (deudas >= 0),
  borrado_en     timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (user_id, mes)
);

do $$
declare t text;
begin
  foreach t in array array['bienes','renta_anual','patrimonio_mes'] loop
    execute format('create trigger tocar_actualizado before update on public.%I for each row execute function public.tocar_actualizado()', t);
    if t <> 'patrimonio_mes' then
      execute format('create trigger historial after insert or update or delete on public.%I for each row execute function public.registrar_historial()', t);
      begin execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null; end;
    end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "ver lo propio" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "crear lo propio" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "editar lo propio" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

create or replace function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'Debes iniciar sesión'; end if;
  delete from public.patrimonio_mes        where user_id = u;
  delete from public.renta_anual           where user_id = u;
  delete from public.bienes                where user_id = u;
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
