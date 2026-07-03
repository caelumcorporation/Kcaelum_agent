# Lote Almendra LATAM — bases multi-país + integraciones + métodos científicos

> **Cómo usar:**
> 1. NO otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 4-5h CC.

> **Prerequisitos tuyos antes de lanzar:**
> - Google Cloud Console: crear OAuth Client ID web + habilitar Calendar API. Pegá `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en Vercel env vars.
> - Zoom Marketplace: crear app OAuth + scopes `meeting:write`. Pegá `ZOOM_CLIENT_ID` y `ZOOM_CLIENT_SECRET`.
> - PayPal Developer: crear Sandbox app. Pegá `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET`.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Cero "hacé", "tenés", "andá", "decime", "fijate". Formas de "tú": haz, tienes, anda, dime, fíjate.

## Misión

Cerrar paridad con Almendra en data + integraciones para mercado LATAM completo (no solo Perú).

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
4. RLS siempre en tablas nuevas.
5. Migraciones aditivas e idempotentes.
6. NO usar `<img>`, usar `next/image`.
7. Tokens OAuth encriptados en BD (usar `pgcrypto` o Supabase Vault).

## Bloque 1 — Bases de datos multi-país

### 1.1 Migración 0054 — fuentes de alimentos
```sql
alter table public.foods
  add column if not exists country_code text default 'PE',
  add column if not exists data_source text;

create table if not exists public.food_databases (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, -- 'cenan-pe', 'usda', 'smae-mx', 'inta-cl', 'argenfoods', 'ucuenca-ec', 'tcac-co'
  name text not null,
  country_code text not null,
  flag_emoji text,
  is_active boolean default true
);

insert into public.food_databases (code, name, country_code, flag_emoji) values
  ('cenan-pe', 'CENAN', 'PE', '🇵🇪'),
  ('usda-en-es', 'USDA (español)', 'US', '🇺🇸'),
  ('smae-mx', 'SMAE', 'MX', '🇲🇽'),
  ('inta-cl', 'INTA', 'CL', '🇨🇱'),
  ('argenfoods', 'ARGENFOODS', 'AR', '🇦🇷'),
  ('ucuenca-ec', 'UCUENCA', 'EC', '🇪🇨'),
  ('tcac-co', 'TCAC', 'CO', '🇨🇴')
on conflict (code) do nothing;

alter table public.professionals
  add column if not exists active_food_databases text[] default array['cenan-pe'];
```

### 1.2 UI selector en Settings → Ajustes Generales

Nueva sección "Bases de datos de alimentos":
- Lista de BDs disponibles con bandera + nombre + país.
- Checkbox para activar/desactivar cada una.
- Default: solo CENAN-PE marcada.
- Texto: "Las BDs activas aparecerán en el buscador de alimentos del plan builder."

### 1.3 Seeds de alimentos por BD

Crear seeds (migraciones 0055-0060 si hace falta, o cargar a demanda):
- USDA: usar API gratuita `https://api.nal.usda.gov/fdc/v1/foods/search` (requiere API key gratis, env `USDA_API_KEY`). Si no hay key → solo registrar la BD, sin importar foods.
- México (SMAE): hard-code top 200 alimentos peruano-mexicanos comunes.
- Chile (INTA): hard-code top 200 alimentos comunes.
- Argentina (ARGENFOODS): idem.
- Ecuador (UCUENCA): idem.
- Colombia (TCAC): idem.

Para no inflar el repo con 10MB de seeds, usar **lazy load**: cuando el nutri activa una BD, el primer search trae los foods on-demand de un endpoint serverless.

### 1.4 Filtro en buscador de alimentos del plan builder

En el componente que busca alimentos para agregar al plan:
- Dropdown "BD: [USDA] [CENAN] [todas]" con banderitas.
- Filtra los resultados según las BDs activas del nutri.

Commit: `feat(foods): bases de datos multi-país + selector + filtro en plan builder`.

## Bloque 2 — Cuentas vinculadas (Google + Zoom + PayPal)

### 2.1 Migración 0061 — tokens OAuth
```sql
create table if not exists public.professional_oauth_connections (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  provider text not null check (provider in ('google','zoom','paypal','outlook')),
  external_account_email text,
  access_token text, -- encriptado
  refresh_token text, -- encriptado
  expires_at timestamptz,
  scopes text[],
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(professional_id, provider)
);

alter table public.professional_oauth_connections enable row level security;
create policy "oauth_by_professional" on public.professional_oauth_connections
  for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());
```

### 2.2 Server actions OAuth

Crear `apps/web/lib/oauth/` con:
- `google.ts` — flow OAuth Google (`googleapis` SDK), encrypt tokens con `crypto.subtle` o `pgcrypto`.
- `zoom.ts` — flow OAuth Zoom.
- `paypal.ts` — flow OAuth PayPal.

Rutas:
- `app/api/auth/google/connect/route.ts` — inicia flow.
- `app/api/auth/google/callback/route.ts` — recibe code, intercambia por token, guarda en BD.
- Idem para zoom y paypal.

### 2.3 UI en Settings → Apps vinculadas

3 cards:
- **Google Calendar** — Conectado · `usuario@gmail.com` · [Desconectar] | [Vincular cuenta].
- **Zoom** — Conectado / Vincular cuenta.
- **PayPal** — Conectado / Vincular cuenta.

Si está vinculado, mostrar email + scopes + botón desconectar.

Commit: `feat(oauth): cuentas vinculadas Google + Zoom + PayPal con tokens encriptados`.

## Bloque 3 — Métodos de % grasa configurables

### 3.1 Migración 0062
```sql
alter table public.professionals
  add column if not exists body_fat_method text default 'yuhasz'
    check (body_fat_method in ('yuhasz','siri','brozek','jackson_pollock_3','jackson_pollock_7'));
```

### 3.2 Lógica de cálculo

Crear `apps/web/lib/anthropometry/body-fat.ts` con funciones:
- `calculateYuhasz(skinfolds, sex, age)`
- `calculateSiri(bodyDensity)` (Siri = ((4.95 / BD) - 4.5) * 100)
- `calculateBrozek(bodyDensity)` (Brozek = ((4.57 / BD) - 4.142) * 100)
- `calculateJacksonPollock3(skinfolds, sex, age)` — fórmula JP3.
- `calculateJacksonPollock7(skinfolds, sex, age)` — fórmula JP7.

Cada método define qué pliegues necesita (mostrar al nutri qué medidas tomar).

### 3.3 UI selector en Settings → Herramientas científicas

Nueva sección:
- "Método de cálculo de % grasa":
  - Radio Yuhasz · Siri · Brozek · Jackson-Pollock 3 · Jackson-Pollock 7.
  - Muestra qué pliegues requiere cada uno.
  - Botón "Guardar método".

### 3.4 Aplicar en cálculo de antropometría

Donde se calcule % grasa (en ficha del paciente, comparador, etc.), usar el método del nutri.

Commit: `feat(anthropometry): métodos configurables de % grasa (Yuhasz/Siri/Brozek/JP3/JP7)`.

## Bloque 4 — FFQ (Formulario de frecuencia de consumo)

### 4.1 Migración 0063
```sql
create table if not exists public.ffq_groups (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals(id) on delete cascade,
  name text not null,
  items text[] not null, -- ej. ['arroz','maíz','quinua']
  is_default boolean default false,
  created_at timestamptz default now()
);

-- Seed con 12 grupos por default (basado en estándar de Almendra)
insert into public.ffq_groups (professional_id, name, items, is_default) values
  (null, 'Cereales', array['arroz','maíz','harina de trigo','galletas','cereales en hojuelas'], true),
  (null, 'Viandas', array['papa','boniato','yuca','plátano','malanga'], true),
  (null, 'Lácteos', array['leche','yogurt','queso','mantequilla'], true),
  (null, 'Carnes', array['pollo','res','cerdo','pavo'], true),
  -- ... etc
on conflict do nothing;

create table if not exists public.ffq_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  professional_id uuid not null references public.professionals(id) on delete cascade,
  group_id uuid not null references public.ffq_groups(id),
  frequency text check (frequency in ('diario','semanal','quincenal','mensual','nunca','rara_vez')),
  servings_per_unit numeric,
  created_at timestamptz default now()
);
```

### 4.2 UI en cuestionario asincrónico del paciente

Agregar un step nuevo opcional: "Frecuencia de consumo".
- Para cada grupo del FFQ del nutri, el paciente marca frecuencia + porciones.

### 4.3 UI en Settings → Herramientas científicas

Sección "Formulario de frecuencia de consumo":
- Lista de grupos (default + custom del nutri).
- CRUD: agregar grupo · editar items · eliminar.

### 4.4 Vista del nutri en ficha del paciente

Tab "FFQ" o sección en Ficha clínica:
- Tabla con grupos + frecuencia reportada + porciones.
- Identificar grupos sub/sobre-consumidos.

Commit: `feat(ffq): formulario de frecuencia de consumo (grupos + respuestas paciente + análisis)`.

## Bloque 5 — Antropometría 11+ pliegues

### 5.1 Migración 0064
```sql
alter table public.measurements
  add column if not exists axilar_medial_skinfold_mm numeric(4,1),
  add column if not exists muslo_medial_skinfold_mm numeric(4,1),
  add column if not exists torax_skinfold_mm numeric(4,1);
```

### 5.2 Component `<AnthropometryFields />`

Agregar los 3 pliegues nuevos al protocolo ISAK 3 (que ya estaba como visual sin persistir).

### 5.3 Cálculos derivados

Actualizar funciones de % grasa para usar los 3 pliegues nuevos si están disponibles.

Commit: `feat(anthropometry): 3 pliegues ISAK extra (axilar/muslo/tórax) persistidos`.

## Bloque 6 — API Keys públicas

### 6.1 Migración 0065
```sql
create table if not exists public.professional_api_keys (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  name text not null,
  key_hash text not null unique, -- bcrypt o sha256 del key real
  prefix text not null, -- primeros 8 chars del key (para identificar)
  scopes text[],
  last_used_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz default now()
);
```

### 6.2 UI en Settings → Claves API

- Lista de API keys existentes (mostrar solo prefix).
- Botón "Crear nueva clave" → modal con name + scopes + expiración opcional.
- Al crear, mostrar el key completo UNA SOLA VEZ (no se puede recuperar después).
- Botón "Revocar" en cada key.

### 6.3 Endpoint público

`app/api/public/v1/patients/route.ts` (GET, autenticado con `Bearer <api_key>`):
- Valida key contra hash.
- Devuelve lista de pacientes del professional dueño del key.

Documentar en `docs/api-public.md`.

Commit: `feat(api): claves API públicas del nutri + endpoint GET pacientes`.

## Bloque 7 — Integración PayPal cobros

### 7.1 Server action `createPayPalPayment(amount, description)`

Genera un link de pago PayPal usando el `paypal_access_token` del nutri.

### 7.2 UI en consulta paso 4 "Pago"

Si el nutri tiene PayPal vinculado, agregar botón "Cobrar con PayPal" que abre el link.

Webhook PayPal en `app/api/webhooks/paypal/route.ts` para marcar el pago como completado cuando el paciente paga.

Commit: `feat(payments): cobro de consultas con PayPal`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

## Reporte

`docs/reports/almendra-latam.md` con tabla de bloques + commits + migraciones nuevas + env vars requeridas.

Commit final: `docs: reporte almendra latam (bases multi-país + cuentas + métodos + ffq + isak + api + paypal)`.

=== FIN ===

---

⏱️ **Estimado: 4-5h CC**. Migraciones nuevas: 0054, 0061, 0062, 0063, 0064, 0065 (+ seeds opcionales 0055-0060).
