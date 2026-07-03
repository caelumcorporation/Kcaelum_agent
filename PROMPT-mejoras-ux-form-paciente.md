# Mejoras UX del form de paciente + validaciones (modo autónomo turbo)

> **Cómo usar:**
> 1. Confirma que NO hay otro CC corriendo.
> 2. Árbol limpio.
> 3. `claude --dangerously-skip-permissions`.
> 4. Pega lo que está entre `=== PEGAR DESDE AQUÍ ===` y `=== FIN ===`.
> 5. Estimado: 2-2.5 horas autónomas.

---

=== PEGAR DESDE AQUÍ ===

Modo autónomo TURBO. Castellano peruano neutro, **CERO voseo argentino**. Cero "hacé", "tenés", "andá", "decime", "fijate", "abrí", "pegá", "comparalo", "configurá", "agregá". Usa formas de "tú": haz, tienes, anda/ve, dime, fíjate, abre, pega, compáralo, configura, agrega.

## Misión

Mejorar la UX del form del paciente con 3 cambios estructurales:

1. **Separar "crear" de "editar"** — al CREAR un paciente, solo pedir lo MÍNIMO necesario. El resto se llena por cuestionario asincrónico o en la primera consulta.
2. **Mejorar campos existentes** — teléfono con bandera, edad calculada, validaciones inline.
3. **Agregar campos clínicos faltantes** — solo en el form de EDICIÓN o en el cuestionario, no en el de crear.

Aplicar también al cuestionario asincrónico del paciente donde corresponda.

## Antes de cualquier cosa

```
git log --oneline -5
git status -s
```

Árbol limpio. Si hay diff sin commitear, reportar y detener.

## Reglas inquebrantables

1. Castellano peruano neutro, sin voseo.
2. TypeScript estricto, cero `any`.
3. RLS y backend NO se tocan.
4. NO romper el `PatientForm` existente — extender sin perder la estructura.
5. NO usar `<img>`, usar `next/image`.
6. Migraciones aditivas e idempotentes.

## Bloque 0 — Separar form de CREAR vs form de EDITAR

**Esto es lo más importante del lote.** El form actual (`patient-form.tsx`) mezcla todo en uno. Hay que separarlo:

### 0.1 Form de CREAR — mínimo viable

Reescribir `apps/web/app/(dashboard)/dashboard/patients/new/page.tsx` para usar un componente nuevo `<PatientCreateForm />` (`apps/web/components/dashboard/patient-create-form.tsx`).

Solo estos campos:
- **Nombre completo** (obligatorio).
- **WhatsApp** con bandera y prefijo internacional (obligatorio — sin esto no podemos enviarle el onboarding).
- **Correo** (opcional pero recomendado — para signup del paciente al portal).
- **Fecha de nacimiento** (opcional).
- **Género** (opcional).

**NADA MÁS**. Sin antropometría, sin salud, sin preferencias, sin notas. Todo eso queda para después.

### 0.2 Modal post-creación: "¿Cómo quieres continuar?"

Al hacer submit exitoso del form mínimo, en vez de ir directo a la ficha, abrir un modal con 3 opciones:

```
┌─────────────────────────────────────────────────┐
│  Paciente creado ✓ — María Quispe                │
│                                                  │
│  ¿Cómo prefieres seguir?                         │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ 📱 Enviarle cuestionario por WhatsApp      │ │
│  │ El paciente llena sus datos a su ritmo     │ │
│  │ (recomendado)                              │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ 📅 Programar primera consulta              │ │
│  │ Agendar fecha + tipo (virtual/presencial)  │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ ✍️ Completar la ficha ahora                │ │
│  │ Abrir form completo de edición             │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  [Saltar — ir a la ficha]                        │
└─────────────────────────────────────────────────┘
```

Las 3 opciones llevan a:
- **Cuestionario** → genera link de onboarding (ya existe el flow) y abre composer de WhatsApp con el link pre-armado.
- **Programar consulta** → modal de "Iniciar consulta" existente (ya existe) con el paciente pre-seleccionado.
- **Completar ficha** → redirect a `/dashboard/patients/[id]/edit` (form completo).
- **Saltar** → redirect a `/dashboard/patients/[id]` (ficha vacía).

### 0.3 Form de EDITAR — completo

El form `<PatientForm />` actual queda como está (no eliminar), pero solo se usa en la ruta `/dashboard/patients/[id]/edit`. Ahí van TODOS los campos (los actuales + los nuevos del Bloque B).

### 0.4 Lista de pacientes — botón "Nuevo paciente"

El botón "+ Nuevo paciente" sigue llevando a `/new` con el form mínimo. La diferencia: ahora es **3-4 campos** en vez de 15.

Commit: `feat(patients): separar form crear (mínimo) de form editar (completo) + modal post-creación`.

---

## Bloque A — Telefono internacional con bandera

### A.1 Instalar librería
```bash
cd apps/web && pnpm add react-international-phone libphonenumber-js
```

### A.2 Crear componente `<PhoneInput />`
`apps/web/components/ui/phone-input.tsx` (Client Component):

```typescript
"use client";
import { PhoneInput as IntlPhoneInput } from "react-international-phone";
import "react-international-phone/style.css";
import { isPhoneValid } from "@/lib/phone";

type Props = {
  name: string;
  defaultValue?: string;
  required?: boolean;
  defaultCountry?: string; // 'pe' por default
};

export function PhoneInput({ name, defaultValue, required, defaultCountry = "pe" }: Props) {
  // Wrappear el componente para que envíe valor E.164 en formData
  // y mantenga estilo cream + acento KCAELUM
}
```

Crear `apps/web/lib/phone.ts`:
```typescript
import { parsePhoneNumberFromString } from "libphonenumber-js";

export function isPhoneValid(phone: string): boolean {
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.isValid() ?? false;
}

export function formatPhoneDisplay(phone: string): string {
  const parsed = parsePhoneNumberFromString(phone);
  return parsed?.formatInternational() ?? phone;
}
```

### A.3 Aplicar en el form
En `patient-form.tsx`:
- Reemplazar el input de WhatsApp por `<PhoneInput name="whatsapp_number" defaultCountry="pe" required={false} />`.
- **Eliminar el campo "Teléfono fijo"** (`name="phone"`). En la base de datos se queda como columna nullable (no la borramos por compat).
- Renombrar la sección a "Datos de contacto" si decía "Teléfono".

Aplicar el mismo componente en cualquier otro form que pida teléfono (cuestionario del paciente, settings del nutri, etc.).

Commit: `feat(form): teléfono internacional con bandera y validación`.

## Bloque B — Campos nuevos del paciente

### B.1 Migración 0051

`supabase/migrations/0051_patient_new_fields.sql`:

```sql
-- Campos nuevos del PatientForm (todos nullable, aditivos)
alter table public.patients
  add column if not exists occupation text,
  add column if not exists document_type text check (document_type in ('dni','ce','passport','other')),
  add column if not exists document_number text,
  add column if not exists insurance_type text check (insurance_type in ('sis','essalud','eps','particular','none')),
  add column if not exists referral_source text,  -- 'referido','instagram','facebook','google','tiktok','otro'
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists emergency_contact_relation text,
  add column if not exists civil_status text check (civil_status in ('soltero','casado','conviviente','divorciado','viudo','otro')),
  add column if not exists preferred_language text default 'es' check (preferred_language in ('es','en','qu'));

-- Índice para búsqueda por documento (dedup en importador)
create index if not exists idx_patients_document
  on public.patients(professional_id, document_type, document_number)
  where document_number is not null;
```

### B.2 Agregar campos al form

En `patient-form.tsx`, sección "Datos personales":

- **Ocupación** (text input, opcional).
- **Documento de identidad**: 2 inputs juntos — Select del tipo (DNI/CE/Pasaporte/Otro) + input del número con validación condicional:
  - DNI: 8 dígitos numéricos exactos.
  - CE: 9 dígitos numéricos.
  - Pasaporte: 6-12 alfanumérico.
- **Estado civil** (Select, opcional).
- **Idioma preferido** (Select default español, opcional).

Nueva sección "Contacto de emergencia" (colapsable, opcional):
- Nombre completo.
- Teléfono (usar el mismo `<PhoneInput />`).
- Relación (Select: padre/madre/pareja/hijo/hermano/amigo/otro).

Nueva sección "Salud y seguro" (extender la existente):
- Tipo de seguro (Select).

Nueva sección "Marketing" (colapsable, opcional al final):
- ¿Cómo te enteraste? (Select con opciones predefinidas + textarea libre si elige "otro").

Commit: `feat(patients): campos nuevos (ocupación, documento, contacto emergencia, seguro, marketing)`.

## Bloque C — Edad calculada + validaciones inline

### C.1 Edad calculada

En `patient-form.tsx`, junto al campo `birth_date`, mostrar la edad calculada en tiempo real cuando el usuario seleccione fecha:

```tsx
<div className="text-sm text-fg-muted mt-1">
  {age !== null && `${age} años cumplidos`}
</div>
```

Calcular en cliente con un `useState` + `useEffect` que escuche cambios del input.

### C.2 Validaciones inline

Implementar feedback visual en tiempo real (no esperar al submit):
- **Email**: regex básico + dot atómico. Mensaje rojo "Correo no válido" si falla.
- **DNI/CE/Pasaporte**: validar formato según tipo seleccionado.
- **Phone**: la librería ya valida via libphonenumber-js, usar su `isValid`.

Estilo:
- Input con `border-destructive` si hay error.
- Mensaje rojo debajo del input, `text-[11px]`.
- Mensaje verde "Válido ✓" si pasa validación de campos críticos (opcional, solo en email/phone/documento).

Commit: `feat(form): edad calculada + validaciones inline en tiempo real`.

## Bloque D — Comportamiento del form

### D.1 Confirmar abandono con cambios sin guardar

Implementar hook `useUnsavedChanges`:

```typescript
// apps/web/lib/hooks/use-unsaved-changes.ts
"use client";
import { useEffect } from "react";

export function useUnsavedChanges(hasChanges: boolean) {
  useEffect(() => {
    if (!hasChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasChanges]);
}
```

Usar en `PatientForm`:
```typescript
const [isDirty, setIsDirty] = useState(false);
useUnsavedChanges(isDirty);

// onChange de cualquier input → setIsDirty(true)
// onSubmit exitoso → setIsDirty(false)
```

### D.2 Autoguardado de borrador en localStorage

Solo para el form de "crear nuevo paciente" (NO para editar — riesgo de mezclar borradores entre pacientes).

```typescript
const DRAFT_KEY = "kcaelum:patient-draft";

// Cada 30 seg autoguardado
useEffect(() => {
  if (!isDirty) return;
  const t = setInterval(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(formData));
  }, 30000);
  return () => clearInterval(t);
}, [formData, isDirty]);

// Al montar, ofrecer recuperar
useEffect(() => {
  const draft = localStorage.getItem(DRAFT_KEY);
  if (draft) {
    // Mostrar banner: "Recuperar borrador anterior? [Sí] [Descartar]"
  }
}, []);

// Al submit exitoso, limpiar:
localStorage.removeItem(DRAFT_KEY);
```

Estilo del banner: card cream con border accent + 2 botones.

⚠️ **NUNCA guardar tokens, contraseñas, o datos sensibles en localStorage** — solo campos del form.

Commit: `feat(form): confirmación abandono + autoguardado de borrador en localStorage`.

## Bloque E — Aplicar también al cuestionario asincrónico

En `apps/web/components/onboarding/onboarding-form.tsx`:
- Usar el mismo `<PhoneInput />` para WhatsApp del paciente.
- Validaciones inline para email/phone/documento.
- Confirmar abandono.

El cuestionario YA tiene autoguardado del estado (`save_onboarding_response` RPC), no toques eso.

Commit: `feat(onboarding): PhoneInput + validaciones inline en cuestionario del paciente`.

## Bloque F — Documentación

Actualizar:
- `docs/handoff-context.md` — mencionar los campos nuevos.
- `docs/setup-resend.md` — sin cambios.
- Nuevo `docs/form-patterns.md` documentando PhoneInput + UnsavedChanges + draft autosave para reuso futuro.

Commit: `docs(forms): patrones de UX (phone intl, unsaved changes, autoguardado)`.

## Verificación final

```bash
pnpm typecheck
pnpm lint
pnpm --filter web build
```

Todo verde.

## Reporte final

Crea `docs/reports/mejoras-ux-form-paciente.md` con:
- Tabla de campos nuevos agregados al schema.
- Validaciones aplicadas.
- Migración a aplicar (0051).
- Pendientes (lo que recomiendas pero no aplicaste).

Commit final: `docs: reporte mejoras UX form de paciente`.

=== FIN ===

---

## 📋 Después de que CC termine

1. **Aplicar migración `0051_patient_new_fields.sql`** en Supabase.
2. Push + esperar deploy Vercel.
3. Smoke test rápido:
   - Crear paciente nuevo con todos los campos.
   - Probar bandera del phone (cambiar país → ver el prefijo cambiar).
   - Llenar form, recargar página → ver banner de recuperar borrador.
   - Validar DNI inválido (7 dígitos) → ver error rojo.

## ⏱️ Estimado

2-2.5 horas autónomas. Incluye 1 migración nueva + 6 commits.
