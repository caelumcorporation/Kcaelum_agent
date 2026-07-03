# Smoke test manual E2E

Recorrido manual para validar los flujos críticos antes de un release. Marca
cada paso. Si algo falla, anótalo en `docs/known-issues.md`.

Formato por paso: **Qué hacer** → _qué esperar_ → ⚠️ _qué reportar si falla_.

---

## 1. Auth: signup → confirmar email → login

- [ ] Ir a `/signup`, intentar enviar sin marcar el checkbox de términos.
  → _El form no envía (checkbox obligatorio)._
- [ ] Completar nombre, email, contraseña (≥8), marcar términos, enviar.
  → _Redirige a `/auth/confirm-email` con el email mostrado._
  → ⚠️ _Si da error de contraseña corta o no redirige._
- [ ] Revisar bandeja → llega correo de confirmación con branding KCAELUM.
  → ⚠️ _Si no llega: revisar SMTP custom en Supabase (`docs/setup-resend.md`)._
- [ ] Click en el enlace → vuelve a la app autenticado (`/dashboard`).
- [ ] Cerrar sesión, intentar login sin confirmar (otra cuenta) →
  _aparece banner "reenviar email de confirmación"._
- [ ] Login con la cuenta confirmada → entra al dashboard.

## 2. Recovery de contraseña (E2E)

- [ ] `/login` → "¿Olvidaste tu contraseña?" → `/forgot-password`.
- [ ] Enviar el correo → _pantalla "Revisa tu correo" (sin revelar si existe)._
- [ ] Abrir el enlace del correo → `/reset-password`.
- [ ] Poner contraseña <8 → _error_. Contraseñas que no coinciden → _error_.
- [ ] Contraseña válida → _redirige a `/dashboard?welcome=password-updated`._
- [ ] Cerrar sesión y entrar con la nueva contraseña.

## 3. Paciente con invitación → onboarding → datos aplicados

- [ ] `/dashboard/patients/new` → tarjeta "Onboarding del paciente":
  nombre + email + WhatsApp → "Crear y enviar onboarding".
  → _Redirige a la pantalla de onboarding con link + share (WhatsApp/Email/QR)._
- [ ] Abrir el link público en incógnito → completar el cuestionario (peso,
  altura, cintura, alergias, objetivo…) hasta "Finalizar".
- [ ] Volver a la ficha del paciente →
  _badge "Onboarding completado DD/MM" + "Ver respuestas crudas"._
  → _Los campos NULL de la ficha se poblaron (objetivo, alergias, etc.)._
  → _Hay una medición con origen "Cargada por el paciente"._
  → ⚠️ _Si sobreescribió datos que el nutri ya tenía (no debe)._

## 4. Consulta virtual: 5 pasos → cobrar → próxima cita

- [ ] En la ficha → "Iniciar consulta" → tipo virtual.
- [ ] Anamnesis → Mediciones → Plan → Pago (monto sugerido + método) →
  Próxima cita.
- [ ] Finalizar → _la consulta queda completada; el pago aparece en Finanzas._

## 5. Plan con IA → PDF → enviar por WhatsApp (copy)

- [ ] Generar un plan con IA (requiere `ANTHROPIC_API_KEY`).
  → ⚠️ _Sin la key: cae a stub local — válido pero anótalo._
- [ ] Abrir el PDF del plan → _se ve el plan + disclaimer médico-legal al final._
- [ ] En la ficha → botón verde "Enviar por WhatsApp" → elegir plantilla
  "plan_delivery" → _preview con variables resueltas_ → "Copiar" / "Abrir
  WhatsApp" → _abre wa.me con el texto._

## 6. Adherencia global

- [ ] Sidebar → "Adherencia" → _tabla con pacientes, adh. 7d/30d, racha,
  alertas; los de menor adherencia primero._
- [ ] Cambiar rango (7/30/90), objetivo, estado → _la tabla se filtra._
- [ ] Ordenar por columnas → _funciona._

## 7. Finanzas del mes

- [ ] `/dashboard/finances` → _ingresos del mes, consultas cobradas, pendientes,
  ticket promedio + gráfico._
- [ ] Filtros por fecha/método/estado → _ok_. Export CSV → _descarga._

## 8. Branding en settings

- [ ] Settings → Mi marca → cambiar color de acento, fuente, logo.
  → _El dashboard y el onboarding público reflejan el branding._

## 9. Búsqueda, tags y archivado

- [ ] `/dashboard/patients` → buscar por nombre/email/teléfono → _filtra._
- [ ] "Gestionar tags" → crear un tag → asignarlo a un paciente desde la ficha
  → _aparece como chip en la lista._
- [ ] Archivar un paciente → _desaparece de "Activos"_. Reactivar → _vuelve._

## 10. Timeline + notas

- [ ] Ficha → tab "Notas" → agregar nota → _aparece en el historial con autor
  y fecha._
- [ ] Filtrar el timeline por tipo y buscar → _funciona._

## 11. Export de datos (habeas data)

- [ ] Ficha → "..." → "Exportar todos los datos" → _descarga un ZIP con
  patient.json, measurements, plans (JSON + PDF), consultas, pagos, onboarding._

## 12. Cmd+K (búsqueda global)

- [ ] Pulsar Cmd/Ctrl+K → _se abre el buscador_; buscar un paciente → _navega._

---

## Antes de marcar el release como OK

- [ ] `pnpm typecheck` verde
- [ ] `pnpm lint` verde
- [ ] `pnpm --filter web build` verde
- [ ] Migraciones 0034–0043 aplicadas (banner de migraciones no aparece)
- [ ] Health-check: `orphan_professionals = 0`
