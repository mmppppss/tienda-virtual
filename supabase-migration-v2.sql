-- ============================================================
-- TIENDA VIRTUAL · Migración v2
-- Ejecutar completo en Supabase → SQL Editor → New query → Run.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================

-- ============================================================
-- 1. PERFILES Y ROLES (admin / cliente)
-- ============================================================

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  rol text not null default 'cliente' check (rol in ('cliente', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- Función segura para saber si el usuario actual es admin.
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

-- Cada usuario nuevo obtiene su perfil de cliente.
create or replace function public.crear_perfil_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil_usuario();

-- Perfiles existentes.
insert into public.perfiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- Dar rol de admin a la cuenta del panel.
update public.perfiles set rol = 'admin' where lower(email) = 'admin@mpps.qzz.io';

-- Políticas de perfiles.
drop policy if exists "Perfil propio" on public.perfiles;
create policy "Perfil propio" on public.perfiles
  for select using (id = auth.uid() or public.es_admin());

drop policy if exists "Admin gestiona perfiles" on public.perfiles;
create policy "Admin gestiona perfiles" on public.perfiles
  for all using (public.es_admin()) with check (public.es_admin());

-- Permisos de API (RLS sigue limitando quién puede ver/escribir).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfiles to authenticated;

-- Productos: solo admins pueden crear/editar/borrar.
drop policy if exists "Admin puede gestionar productos" on public.productos;
drop policy if exists "Admin gestiona productos" on public.productos;
create policy "Admin gestiona productos" on public.productos
  for all using (public.es_admin()) with check (public.es_admin());

-- Categorías: solo admins pueden crear/editar/borrar.
drop policy if exists "Admin puede gestionar categorías" on public.categorias;
drop policy if exists "Admin gestiona categorias" on public.categorias;
create policy "Admin gestiona categorias" on public.categorias
  for all using (public.es_admin()) with check (public.es_admin());

-- Órdenes: los clientes ven las suyas; los admins ven y gestionan todas.
drop policy if exists "Admin gestiona todas las órdenes" on public.ordenes;
drop policy if exists "Admin gestiona todas las ordenes" on public.ordenes;
create policy "Admin gestiona todas las ordenes" on public.ordenes
  for all using (public.es_admin()) with check (public.es_admin());

-- Invitados pueden confirmar pedidos sin cuenta (user_id nulo).
-- Los usuarios autenticados solo pueden crear pedidos a su nombre.
drop policy if exists "Guest checkout" on public.ordenes;
drop policy if exists "Invitados crean pedidos" on public.ordenes;
create policy "Invitados crean pedidos" on public.ordenes
  for insert to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

grant usage on schema public to anon, authenticated;
grant insert on public.ordenes to anon, authenticated;

-- ============================================================
-- 2. STOCK: validar y descontar al confirmar pedido
-- ============================================================

create or replace function public.validar_stock_orden()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  pid uuid;
  qty integer;
  prod_nombre text;
  prod_stock integer;
begin
  if new.estado = 'cancelada' then
    return new;
  end if;

  for item in select value from jsonb_array_elements(new.items) loop
    begin
      pid := (item->>'id')::uuid;
    exception when others then
      continue;
    end;

    qty := coalesce((item->>'cantidad')::integer, 0);
    if qty <= 0 then
      continue;
    end if;

    select nombre, stock into prod_nombre, prod_stock
    from public.productos
    where id = pid
    for update;

    if not found then
      raise exception 'El producto % ya no está disponible', coalesce(item->>'nombre', pid::text)
        using errcode = 'P0001';
    end if;

    if prod_stock < qty then
      raise exception 'Sin stock suficiente para "%" (disponible: %)', prod_nombre, prod_stock
        using errcode = 'P0001';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists validar_stock_orden_trigger on public.ordenes;
create trigger validar_stock_orden_trigger
  before insert on public.ordenes
  for each row execute function public.validar_stock_orden();

create or replace function public.descontar_stock_orden()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  pid uuid;
  qty integer;
begin
  if new.estado = 'cancelada' then
    return new;
  end if;

  for item in select value from jsonb_array_elements(new.items) loop
    begin
      pid := (item->>'id')::uuid;
    exception when others then
      continue;
    end;

    qty := coalesce((item->>'cantidad')::integer, 0);
    if qty <= 0 then
      continue;
    end if;

    update public.productos
    set stock = greatest(stock - qty, 0)
    where id = pid;
  end loop;

  return new;
end;
$$;

drop trigger if exists descontar_stock_orden_trigger on public.ordenes;
create trigger descontar_stock_orden_trigger
  after insert on public.ordenes
  for each row execute function public.descontar_stock_orden();

-- Si un pedido se cancela, devolver las unidades al stock.
create or replace function public.reponer_stock_cancelada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  pid uuid;
  qty integer;
begin
  if new.estado = 'cancelada' and old.estado is distinct from 'cancelada' then
    for item in select value from jsonb_array_elements(new.items) loop
      begin
        pid := (item->>'id')::uuid;
      exception when others then
        continue;
      end;
      qty := coalesce((item->>'cantidad')::integer, 0);
      if qty > 0 then
        update public.productos set stock = stock + qty where id = pid;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists reponer_stock_cancelada_trigger on public.ordenes;
create trigger reponer_stock_cancelada_trigger
  after update of estado on public.ordenes
  for each row execute function public.reponer_stock_cancelada();

-- ============================================================
-- 3. DESCUENTOS POR PRODUCTO
-- ============================================================

alter table public.productos
  add column if not exists descuento_porcentaje numeric(5, 2) not null default 0;

alter table public.productos
  drop constraint if exists productos_descuento_check;

alter table public.productos
  add constraint productos_descuento_check
  check (descuento_porcentaje >= 0 and descuento_porcentaje <= 90);

-- ============================================================
-- 4. CONFIGURACIÓN DE LA TIENDA (nombre, icono, colores)
-- ============================================================

create table if not exists public.configuracion (
  id integer primary key default 1 check (id = 1),
  nombre_tienda text not null default 'Tienda',
  descripcion text default 'Los mejores productos al mejor precio',
  icono_url text,
  color_primario text not null default '#2563EB',
  color_secundario text not null default '#1E40AF',
  color_acento text not null default '#2563EB',
  sitio_web text default 'mpps.qzz.io/tienda-virtual',
  actualizado_en timestamptz not null default now()
);

alter table public.configuracion enable row level security;

drop policy if exists "Configuracion publica" on public.configuracion;
create policy "Configuracion publica" on public.configuracion
  for select using (true);

drop policy if exists "Admin configura la tienda" on public.configuracion;
create policy "Admin configura la tienda" on public.configuracion
  for all using (public.es_admin()) with check (public.es_admin());

grant usage on schema public to anon, authenticated;
grant select on public.configuracion to anon, authenticated;
grant insert, update, delete on public.configuracion to authenticated;

insert into public.configuracion (id)
values (1)
on conflict (id) do nothing;

-- ============================================================
-- 5. AJUSTES OPCIONALES
-- ============================================================
-- Para dar permisos de admin a otra cuenta:
-- update public.perfiles set rol = 'admin' where lower(email) = 'otro@email.com';
--
-- Para quitar admin:
-- update public.perfiles set rol = 'cliente' where lower(email) = 'otro@email.com';
-- ============================================================
