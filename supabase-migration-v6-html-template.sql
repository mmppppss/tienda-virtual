-- ============================================================
-- TIENDA VIRTUAL · Migración v6
-- Plantilla HTML del generador de imágenes (modo avanzado)
-- Ejecutar en Supabase → SQL Editor → New query → Run.
-- Idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================

-- Plantilla HTML personalizada. Se guarda desde
-- Admin → Generador de imágenes → HTML avanzado.
-- Null = usar la plantilla por defecto.
alter table public.configuracion
  add column if not exists html_poster_template text;

-- La fila única de configuración ya existe desde la v2.
-- No hace falta tocar los permisos: la política "Admin configura la tienda"
-- ya permite insert/update solo a administradores, y la lectura es pública.

-- ============================================================
-- Verificación rápida (opcional)
-- ============================================================
-- select id, html_poster_template is not null as tiene_plantilla
-- from public.configuracion where id = 1;
-- ============================================================
