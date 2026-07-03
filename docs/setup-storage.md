# Setup Supabase Storage (logo y foto)

El uploader de Settings → Mi marca sube imágenes al bucket `branding` de
Supabase Storage y guarda la URL pública en `professionals.logo_url` /
`photo_url`.

## Crear el bucket

Supabase Dashboard → **Storage → New bucket**:

- Name: `branding`
- **Public bucket: ON** (las URLs del logo se usan en planes/emails/página
  pública, deben ser legibles sin auth).

## Policies

Para un bucket público, la lectura ya es pública. Para la **subida**, agrega
una policy que permita a cada profesional escribir solo en su carpeta
(`<uid>/...`). En Storage → Policies → `branding`:

```sql
-- INSERT (subir)
create policy "branding_upload_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'branding'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- UPDATE (upsert)
create policy "branding_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'branding'
  and (storage.foldername(name))[1] = auth.uid()::text
);
```

La lectura pública la cubre el flag "Public bucket".

## Cómo funciona en la app

- `components/dashboard/settings/image-uploader.tsx` sube el archivo a
  `branding/<uid>/logo-<ts>.<ext>`, obtiene la URL pública y la escribe en el
  input `logo_url` (o `photo_url`). Al guardar el form de marca, se persiste.
- Si el bucket no existe o falta la policy, el uploader muestra un error claro
  y el nutri puede seguir pegando una URL manual.
