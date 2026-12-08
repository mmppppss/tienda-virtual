-- ============================================================
-- TIENDA VIRTUAL · Migración v3
-- Almacenamiento de imágenes de productos en Supabase Storage
-- Ejecutar completo en Supabase → SQL Editor → New query → Run.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================

-- Bucket público para las fotos de productos.
-- Límite de 5 MB y formatos permitidos, igual que valida el panel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'productos',
  'productos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Cualquiera puede ver las imágenes del bucket.
drop policy if exists "Productos: lectura publica" on storage.objects;
create policy "Productos: lectura publica" on storage.objects
  for select
  using (bucket_id = 'productos');

-- Solo los administradores pueden subir, reemplazar o borrar imágenes.
drop policy if exists "Productos: admin sube" on storage.objects;
create policy "Productos: admin sube" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and public.es_admin());

drop policy if exists "Productos: admin actualiza" on storage.objects;
create policy "Productos: admin actualiza" on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and public.es_admin())
  with check (bucket_id = 'productos' and public.es_admin());

drop policy if exists "Productos: admin elimina" on storage.objects;
create policy "Productos: admin elimina" on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and public.es_admin());

-- ============================================================
-- Nota
-- ============================================================
-- Después de ejecutar esta migración, las imágenes nuevas se suben
-- desde Admin → Productos → Nuevo/Editar producto → "Subir imagen".
--
-- Las fotos que ya están en public/productos del repositorio siguen
-- funcionando. Si querés pasarlas al bucket, se pueden migrar con
-- scripts/migrate-images.mjs (requiere ADMIN_EMAIL y ADMIN_PASSWORD).
-- ============================================================
