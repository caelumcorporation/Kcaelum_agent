# Lote Calendario + Google Sync — vista calendario + OAuth + sync bidireccional

> **Cómo usar:**
> 1. **REQUIERE** que el lote "Almendra LATAM" ya esté hecho (necesita OAuth Google).
> 2. NO otro CC corriendo.
> 3. Árbol limpio.
> 4. `claude --dangerously-skip-permissions`.
> 5. Pega entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 6. Estimado: 5.5-6.5h CC.

> **Prerrequisito tuyo**: Google Cloud Console con OAuth Client + Calendar API + scope `https://www.googleapis.com/auth/calendar`. Vars: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (ya seteadas del lote anterior).

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. **Castellano peruano neutro, CERO voseo argentino.** Usa "tú": haz, tienes, anda, dime, fíjate, configura, agrega.

## Misión

Implementar vista calendario completa (mensual/semanal/diaria/agenda) en la sección Citas + sync bidireccional con Google Calendar para que el nutri vea TODO su día en una sola agenda.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio. Verifica que la tabla `professional_oauth_connections` exista (del lote Almendra LATAM).

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto.
3. RLS siempre.
4. Migraciones aditivas e idempotentes.
5. Webhooks de Google con verificación de firma.

## Bloque 1 — Vista calendario

### 1.1 Instalar librería

```bash
cd apps/web && pnpm add @fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid @fullcalendar/interaction @fullcalendar/list
```

Alternativa más liviana si querés evitar `@fullcalendar`: `react-big-calendar` (pero menos features de drag&drop).

### 1.2 Componente `<CalendarView />`

`apps/web/components/dashboard/calendar/calendar-view.tsx` (Client Component).

Vistas: Mes, Semana, Día, Agenda (lista).

Eventos a renderizar:
- **Citas KCAELUM** (verde `--accent`): de `appointments` + `consultations`.
- **Bloques no disponibles** (gris rayado): "Almuerzo", "Reunión personal" (creados por el nutri).
- **Eventos externos de Google Cal** (azul claro, opacity 0.6): solo lectura, solo si OAuth Google está vinculado.

Interacciones:
- Click en slot vacío → modal "Crear cita" pre-rellenado con esa fecha/hora.
- Click en evento KCAELUM → modal con detalles + botones (Ver paciente · Iniciar consulta · Editar · Eliminar).
- Click en evento externo → tooltip "Evento personal de Google Calendar".
- Drag & drop para mover cita (KCAELUM events solamente).

### 1.3 Reemplazar la vista actual de "Próximas" en `/dashboard/appointments`

La vista actual de lista pasa a ser una de las 4 vistas (Agenda).

Commit: `feat(calendar): vista calendario completa (mes/semana/día/agenda) con drag&drop`.

## Bloque 2 — OAuth Google Calendar (ya está parcial del lote LATAM)

Verificar que `professional_oauth_connections` tenga rows con `provider='google'` y `scopes` incluya `https://www.googleapis.com/auth/calendar`.

Si no incluye ese scope (el lote LATAM puede haber pedido solo `userinfo.email`), agregar reauth flow que pide los scopes adicionales.

Commit: `feat(oauth): scope calendar para Google + reauth si falta`.

## Bloque 3 — Sync KCAELUM → Google Calendar

### 3.1 Server actions

`apps/web/lib/calendar/google-sync.ts`:
- `syncAppointmentToGoogle(appointmentId)` — crea/actualiza evento en Google Cal.
- `deleteAppointmentFromGoogle(appointmentId)` — elimina evento en Google Cal.

### 3.2 Hooks en server actions existentes

Después de crear/editar/eliminar `appointments` o `consultations`:
```typescript
if (professional.has_google_calendar_sync) {
  await syncAppointmentToGoogle(appointmentId);
}
```

### 3.3 Migración 0070 — mapping
```sql
create table if not exists public.external_calendar_events (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  provider text not null check (provider in ('google','outlook','apple_ical')),
  external_event_id text not null,
  kcaelum_entity_type text check (kcaelum_entity_type in ('appointment','consultation','blocked_time')),
  kcaelum_entity_id uuid,
  external_calendar_id text,
  synced_at timestamptz default now(),
  unique(provider, external_event_id)
);

create index if not exists idx_external_events_professional on public.external_calendar_events(professional_id);
create index if not exists idx_external_events_kcaelum on public.external_calendar_events(kcaelum_entity_type, kcaelum_entity_id);
```

Commit: `feat(calendar): sync KCAELUM → Google Calendar (create/update/delete + mapping)`.

## Bloque 4 — Sync Google Calendar → KCAELUM (webhooks)

### 4.1 Setup watch endpoint

`apps/web/app/api/webhooks/google-calendar/route.ts`:
- POST handler que recibe push notifications de Google.
- Valida `X-Goog-Channel-Token` (token compartido).
- Por cada evento modificado, lee desde Google y actualiza/inserta en `external_calendar_events`.

### 4.2 Registrar watch al vincular Google

Cuando el nutri vincula Google Calendar (OAuth):
- Call `https://www.googleapis.com/calendar/v3/calendars/primary/events/watch` con la URL del webhook + token.
- Guardar `channel_id` + `expiration_at` en `professional_oauth_connections.metadata`.

### 4.3 Renovar watch antes de expirar (cron)

`app/api/cron/renew-google-watches/route.ts` corre diario:
- Por cada nutri con Google vinculado y `watch.expires_at < now() + interval '1 day'`, renueva el watch.

### 4.4 Sync inicial al vincular

Al vincular Google Calendar:
- Importar últimos 90 días de eventos del nutri (read-only, marcados como `external`).
- Para que vea su agenda completa desde el día 1.

Commit: `feat(calendar): sync Google → KCAELUM (webhooks + watch renovación + sync inicial)`.

## Bloque 5 — UI de gestión sync

### 5.1 Settings → Apps → Google Calendar

- Mostrar estado: "Conectado · sync activado · última sync hace 2 min".
- Toggle "Sincronizar citas con Google Calendar" (puede tener Google vinculado para login pero no para sync).
- Botón "Sincronizar ahora" (manual trigger).
- Botón "Desconectar Google Calendar" (mantiene login, solo desactiva sync).

### 5.2 Banner en calendar view

Si el nutri NO tiene Google vinculado:
- Banner pequeño "Conectá Google Calendar para ver TODA tu agenda en un solo lugar → [Conectar]".

Si está vinculado:
- Indicador "↻ Sync con Google · última hace X min".

Commit: `feat(calendar): UI gestión sync Google + banner conectar + indicador sync`.

## Bloque 6 — Bloques "no disponible"

### 6.1 Migración 0071
```sql
create table if not exists public.blocked_time (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  title text,
  description text,
  is_recurring boolean default false,
  recurrence_rule text, -- RRULE iCal format opcional
  created_at timestamptz default now()
);

alter table public.blocked_time enable row level security;
create policy "blocked_time_by_professional" on public.blocked_time
  for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());
```

### 6.2 UI en calendar

Botón "+ Bloquear horario" → modal con fecha/hora inicio + fin + título + recurrente opcional.

Renderizado con patrón rayado gris en el calendario.

Commit: `feat(calendar): bloques no disponible (almuerzo, vacaciones, viajes)`.

## Verificación

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

## Reporte

`docs/reports/calendario-google-sync.md` con tabla de bloques + commits + migraciones (0070, 0071) + setup Google Cloud Console requerido.

Commit final: `docs: reporte calendario + google sync`.

=== FIN ===

---

⏱️ **Estimado: 5.5-6.5h CC**. Migraciones nuevas: 0070, 0071.

## 📋 Después de que CC termine

1. Aplicar migraciones 0070 + 0071 en Supabase.
2. Verificar Google Cloud Console: scopes correctos en OAuth, webhook URL agregado.
3. Test E2E:
   - Vincular Google Calendar.
   - Crear cita en KCAELUM → ver en Google.
   - Crear evento en Google → ver en KCAELUM.
   - Bloquear horario → ver rayado en calendario.
