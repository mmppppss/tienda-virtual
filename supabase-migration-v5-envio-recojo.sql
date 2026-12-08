-- ============================================================
-- TIENDA VIRTUAL · Migración v5
-- Costo de envío y punto de retiro configurables
-- Ejecutar en Supabase → SQL Editor → New query → Run.
-- Idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================

-- Fuente (incluida por compatibilidad con la migración v4).
alter table public.configuracion
  add column if not exists fuente text not null default 'Inter';

-- Costo de envío a domicilio (0 = gratis).
alter table public.configuracion
  add column if not exists costo_envio numeric(10, 2) not null default 0;

-- Recojo en local.
alter table public.configuracion
  add column if not exists recojo_activo boolean not null default true;

alter table public.configuracion
  add column if not exists recojo_direccion text
    default 'Avenida Bolívar final oeste';

alter table public.configuracion
  add column if not exists recojo_lat double precision
    default -20.040637031187934;

alter table public.configuracion
  add column if not exists recojo_lng double precision
    default -63.525620890069405;

-- El costo de envío no puede ser negativo.
alter table public.configuracion
  drop constraint if exists configuracion_costo_envio_check;

alter table public.configuracion
  add constraint configuracion_costo_envio_check
  check (costo_envio >= 0);

-- Asegurar que exista la fila única de configuración.
insert into public.configuracion (id)
values (1)
on conflict (id) do nothing;

-- Completar valores por defecto si la fila ya existía con nulos.
update public.configuracion
set
  costo_envio = coalesce(costo_envio, 0),
  recojo_activo = coalesce(recojo_activo, true),
  recojo_direccion = coalesce(recojo_direccion, 'Avenida Bolívar final oeste'),
  recojo_lat = coalesce(recojo_lat, -20.040637031187934),
  recojo_lng = coalesce(recojo_lng, -63.525620890069405)
where id = 1;

-- ============================================================
-- Notas
-- ============================================================
-- El costo de envío se suma al total del pedido cuando el cliente
-- elige "Envío a domicilio". El recojo en local no tiene costo.
-- ============================================================
