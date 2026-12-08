-- ============================================================
-- TIENDA VIRTUAL · Migración v4
-- Fuente de la tienda (Google Fonts)
-- Ejecutar en Supabase → SQL Editor → New query → Run.
-- Idempotente.
-- ============================================================

alter table public.configuracion
  add column if not exists fuente text not null default 'Inter';

-- Valores sugeridos (nombre exacto de Google Fonts):
-- Inter, Poppins, Montserrat, Nunito, Lato, Rubik, DM Sans, Outfit,
-- Plus Jakarta Sans, Raleway, Playfair Display, Libre Baskerville
