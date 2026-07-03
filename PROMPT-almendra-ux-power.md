# Lote Almendra UX power — lista pacientes mejorada + widgets + galería + campos propios

> **Cómo usar:**
> 1. NO otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 4-5h CC.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Cero "hacé", "tenés", "andá", "decime", "fijate". Formas de "tú": haz, tienes, anda, dime, fíjate, configura, agrega.

## Misión

Mejorar la UX del nutri con features que Almendra ya tiene y diferencian para usuarios power.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio.

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto.
3. Server Components por defecto.
4. RLS siempre.
5. Migraciones aditivas e idempotentes.
6. NO usar `<img>`, usar `next/image`.

## Bloque 1 — Lista de pacientes mejorada

### 1.1 Cols nuevas en la tabla

En `apps/web/app/(dashboard)/dashboard/patients/page.tsx`:
- **Delta de peso desde inicio** (col): `-3.2 kg` (verde), `+0.4 kg` (rojo), `—` si no hay medición.
- **Días desde alta** (col): "1737 días" calculado de `created_at`.
- **Estado de contacto**: badge "Sin contactar +30d" (gris) si no hay interacción reciente.
- **Iconos de acción inline** (col al final): ✉️ email (mailto:) · 🟢 WhatsApp (wa.me) · 📋 copiar contacto al clipboard.

### 1.2 Query SQL

Hacer la query con joins eficientes (índice 0050 ya cubre lista_pacientes):
```typescript
select patient_id, full_name, ...,
  (select weight_kg from measurements where patient_id = p.id order by measured_at desc limit 1) as current_weight,
  (select weight_kg from measurements where patient_id = p.id order by measured_at asc limit 1) as initial_weight,
  -- ...
```

Commit: `feat(patients): lista con delta peso + días desde alta + badge no contactado + iconos inline`.

## Bloque 2 — Widgets home dashboard

### 2.1 "Mejores pacientes del mes"

Widget card en dashboard home:
- Top 3 pacientes con mayor adherencia este mes.
- Avatar circular + nombre + % adherencia + mini sparkline.

### 2.2 "Pacientes sin contactar +30d"

Widget card debajo:
- Pacientes con `last_contacted_at < now() - interval '30 days'`.
- Top 5.
- CTA "Enviar mensaje" inline por cada uno → abre composer WhatsApp.

Migración 0066 si hace falta:
```sql
alter table public.patients add column if not exists last_contacted_at timestamptz;
```

Actualizar `last_contacted_at` cada vez que se envía mensaje WhatsApp / email / se crea consulta.

Commit: `feat(dashboard): widgets "mejores del mes" + "sin contactar +30d"`.

## Bloque 3 — Reporte PDF de pacientes

### 3.1 Endpoint `app/api/patients/report/route.ts`

GET → genera PDF con la lista de pacientes activos del nutri (usar `@react-pdf/renderer` que ya está):
- Header con nombre del nutri + fecha del reporte + total de pacientes.
- Tabla: Nombre · Edad · Objetivo · Última medición · Adherencia · Plan vigente.
- Footer con paginación.

### 3.2 UI en lista de pacientes

Botón "Reporte PDF" arriba a la derecha (junto a "+ Nuevo paciente").

Commit: `feat(patients): reporte PDF descargable desde lista`.

## Bloque 4 — Galería de imágenes del paciente

### 4.1 Migración 0067
```sql
create table if not exists public.patient_images (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  storage_path text not null,
  tag text, -- 'antes','despues','progreso','plato_comida','documento','otro'
  caption text,
  taken_at date,
  created_at timestamptz default now()
);

create index if not exists idx_patient_images_patient on public.patient_images(patient_id, taken_at desc);

alter table public.patient_images enable row level security;
create policy "patient_images_by_professional"
  on public.patient_images for all
  using (professional_id = auth.uid()) with check (professional_id = auth.uid());

insert into storage.buckets (id, name, public) values ('patient-images', 'patient-images', false)
on conflict (id) do nothing;
```

### 4.2 UI en ficha del paciente

Nueva tab "Galería":
- Grid de imágenes con tag (antes/después/progreso/plato/etc.).
- Filtros por tag + rango de fechas.
- Upload con drag & drop (procesado con `sharp` igual que reportes semanales).
- Click en imagen → modal con preview grande + comparación side-by-side si hay 2+.

Commit: `feat(patients): galería de imágenes con tags + upload drag&drop + signed URLs`.

## Bloque 5 — Campos propios customizables

### 5.1 Migración 0068
```sql
create table if not exists public.professional_custom_fields (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null, -- ej. "Talla de zapato", "Marca de báscula"
  field_type text check (field_type in ('text','number','select','date','boolean')),
  options jsonb, -- para 'select': ["Op1","Op2",...]
  applies_to text default 'patient' check (applies_to in ('patient','consultation')),
  is_required boolean default false,
  display_order int default 0,
  created_at timestamptz default now()
);

create table if not exists public.patient_custom_field_values (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  custom_field_id uuid not null references public.professional_custom_fields(id) on delete cascade,
  value_text text,
  value_number numeric,
  value_date date,
  value_boolean boolean,
  unique(patient_id, custom_field_id)
);
```

### 5.2 UI en Settings → Campos propios

Nueva sección:
- Lista de campos custom del nutri.
- CRUD: agregar campo · editar · eliminar · reordenar.
- Tipos: texto, número, select, fecha, booleano.

### 5.3 UI en ficha del paciente

Nueva sección "Campos propios" en Ficha clínica:
- Renderiza dinámicamente los campos del nutri.
- Inputs según el `field_type`.
- Guarda en `patient_custom_field_values`.

Commit: `feat(custom-fields): campos propios customizables del nutri en ficha del paciente`.

## Bloque 6 — Google Meet auto-open al iniciar consulta virtual

### 6.1 Server action `createGoogleMeetLink(consultationId)`

Si el nutri tiene Google vinculado (de Lote Almendra LATAM):
- Llama Google Calendar API para crear evento con `conferenceData: { createRequest: { ... } }`.
- Recibe el meet link.
- Guarda en `consultations.video_link`.
- Devuelve el link.

### 6.2 Modal "Iniciar consulta" virtual

Si el tipo seleccionado es "Virtual":
- En lugar de pedir "Link manual", auto-genera el Google Meet link.
- Muestra el link y botón "Abrir Meet" + "Copiar link" + "Enviar al paciente por WhatsApp".

### 6.3 Auto-open al iniciar

Al click "Comenzar consulta":
- `window.open(meetLink)` en nueva pestaña.
- Mensaje al paciente vía WhatsApp con el link (si tiene número).

Commit: `feat(consultations): Google Meet auto-open al iniciar consulta virtual + envío por WhatsApp`.

## Bloque 7 — Sub-categorías custom de equivalencias

Mejora del plan builder:
- En la sección de equivalencias, permitir al nutri crear grupos custom con nombre propio:
  - "proteína desayuno"
  - "carbos almuerzo"
  - "grasas cena"
  - etc.
- Cada grupo tiene su donut de macros + lista de alimentos equivalentes.

### 7.1 Migración 0069
```sql
create table if not exists public.equivalence_groups (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null,
  meal_type text, -- 'desayuno','almuerzo','cena','merienda' (opcional)
  created_at timestamptz default now()
);

create table if not exists public.equivalence_group_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.equivalence_groups(id) on delete cascade,
  food_id uuid references public.foods(id) on delete set null,
  amount_grams numeric(6,2),
  amount_units numeric(4,2),
  unit_label text, -- 'gramos','tajadas','unidades medianas'
  display_order int default 0
);
```

### 7.2 UI en plan builder

Donde está el modo "intercambios", agregar gestión de grupos custom:
- Crear/editar/eliminar grupos.
- Donut visual de macros por grupo.
- Alimentos del grupo con drag & drop para reordenar.

Commit: `feat(plans): sub-categorías custom de equivalencias con donut por grupo`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

## Reporte

`docs/reports/almendra-ux-power.md` con tabla de bloques + commits + migraciones nuevas.

Commit final: `docs: reporte almendra ux power (lista + widgets + reporte pdf + galería + campos propios + meet + equivalencias)`.

=== FIN ===

---

⏱️ **Estimado: 4-5h CC**. Migraciones nuevas: 0066, 0067, 0068, 0069.
