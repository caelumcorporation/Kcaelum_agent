# Patrones de UX en formularios

Primitivos reutilizables que salieron del Lote 2 (form de paciente). Úsalos en
cualquier form nuevo del dashboard, del portal del paciente o del cuestionario
asincrónico para mantener la UX consistente.

Todos viven en `apps/web` y son **Client Components** o helpers de cliente: van
dentro de un componente marcado con `"use client"`.

---

## 1. `<PhoneInput />` — teléfono internacional con bandera

Archivo: `apps/web/components/ui/phone-input.tsx`.

Wrapper de [`react-international-phone`](https://www.npmjs.com/package/react-international-phone)
con la estética KCAELUM v8 (cream + acento botánico). Muestra un selector de
país con bandera y prefijo; al cambiar de país, el prefijo se actualiza solo.

### Cómo emite el valor

El componente mantiene un `<input type="hidden" name={name}>` con el valor en
formato **E.164** (ej. `+51999888777`). Así el número viaja en el `FormData`
del Server Action **sin JavaScript extra** ni `onSubmit` manual: solo pon el
`<PhoneInput />` dentro de un `<form action={serverAction}>` y lee
`formData.get(name)` en el server.

### Props

| Prop | Tipo | Default | Descripción |
|---|---|---|---|
| `name` | `string` | — | Nombre del campo en el `FormData` (obligatorio). |
| `defaultValue` | `string` | `""` | Valor inicial en E.164 (para edición). |
| `required` | `boolean` | `false` | Marca el input hidden como requerido. |
| `defaultCountry` | `string` | `"pe"` | ISO2 en minúscula del país inicial. |
| `onChange` | `(value: string, valid: boolean) => void` | — | Notifica al padre el valor E.164 y si es válido. Útil para validación inline. |

### Ejemplo

```tsx
"use client";
import { PhoneInput } from "@/components/ui/phone-input";
import { isPhoneValid } from "@/lib/phone";

// Dentro de un <form action={serverAction}>:
<PhoneInput
  name="whatsapp_number"
  defaultCountry="pe"
  defaultValue={patient.whatsapp_number ?? ""}
  onChange={(value, valid) => setPhoneValid(valid)}
/>;
```

### Validar el número

Para feedback inline o validación previa al submit, usa los helpers de
`apps/web/lib/phone.ts`:

```ts
import { isPhoneValid, formatPhoneDisplay } from "@/lib/phone";

isPhoneValid("+51999888777"); // true  (usa libphonenumber-js)
isPhoneValid(null);           // false
formatPhoneDisplay("+51999888777"); // "+51 999 888 777"
```

> `isPhoneValid` y `formatPhoneDisplay` aceptan `null`/`undefined` y devuelven
> `false` / `""` respectivamente, así que no necesitas guardas extra.

---

## 2. `useUnsavedChanges(hasChanges)` — confirmar abandono

Archivo: `apps/web/lib/hooks/use-unsaved-changes.ts`.

Mientras `hasChanges` sea `true`, el navegador muestra su diálogo nativo de
confirmación si el usuario intenta cerrar la pestaña, recargar o navegar fuera.
Cuando pasa a `false` (típicamente tras un submit exitoso), el aviso se
desactiva.

### Ejemplo

```tsx
"use client";
import { useState } from "react";
import { useUnsavedChanges } from "@/lib/hooks/use-unsaved-changes";

function MiForm() {
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedChanges(isDirty);

  return (
    <form
      action={serverAction}
      onChange={() => { if (!isDirty) setIsDirty(true); }}
    >
      {/* campos */}
    </form>
  );
}
```

Patrón: marca `isDirty` en el primer `onChange` de cualquier campo; ponlo en
`false` justo antes/después del submit exitoso.

---

## 3. Autoguardado de borrador en localStorage

Patrón pensado **solo para el form de crear** (no para editar — mezclar
borradores entre pacientes distintos genera datos cruzados). Guarda los campos
del form periódicamente y ofrece recuperarlos al volver a montar el form.

- **Key:** `kcaelum:patient-draft` (un único borrador de "nuevo paciente").
- **Qué guardar:** solo los valores de los campos del form.
- **Cuándo limpiar:** al submit exitoso, `localStorage.removeItem(DRAFT_KEY)`.

```ts
const DRAFT_KEY = "kcaelum:patient-draft";

// Autoguardar cada 30 s mientras el form esté sucio:
useEffect(() => {
  if (!isDirty) return;
  const t = setInterval(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(formData));
  }, 30_000);
  return () => clearInterval(t);
}, [formData, isDirty]);

// Al montar, ofrecer recuperar (banner cream con border accent + 2 botones):
useEffect(() => {
  const draft = localStorage.getItem(DRAFT_KEY);
  if (draft) {
    // mostrar "¿Recuperar borrador anterior?  [Sí]  [Descartar]"
  }
}, []);
```

> ⚠️ **Nunca** guardes tokens, contraseñas ni datos sensibles en
> `localStorage` — solo los campos del propio form. El borrador es legible por
> cualquier script de la página.

---

## 4. Validaciones inline de formato

Archivo: `apps/web/lib/validation.ts`. Validaciones de **formato** puras (no
tocan backend); dan feedback visual en tiempo real. La obligatoriedad la decide
cada form, no estos helpers.

### `isValidEmail(email)`

Regex básico (un solo `@`, un punto en el dominio). Vacío/`null` → `false`.

```ts
isValidEmail("ana@correo.com"); // true
isValidEmail("ana@correo");     // false
```

### `isValidDocument(type, value)`

Valida el número de documento según su tipo. **Vacío = válido** (el documento
es opcional; si lo quieres obligatorio, valida la longitud aparte).

| `type` | Formato esperado |
|---|---|
| `dni` | 8 dígitos exactos |
| `ce` | 9 dígitos exactos |
| `passport` | 6 a 12 alfanuméricos |
| `other` | cualquier valor no vacío |

```ts
isValidDocument("dni", "12345678");      // true
isValidDocument("dni", "1234567");       // false (7 dígitos)
isValidDocument("passport", "AB1234");   // true
isValidDocument("dni", "");              // true (vacío = ok)
```

### `documentHint(type)`

Texto de ayuda con el formato esperado, para mostrar bajo el input
(`"8 dígitos"`, `"9 dígitos"`, `"6 a 12 caracteres alfanuméricos"`).

```ts
documentHint("dni"); // "8 dígitos"
```

### Patrón visual sugerido

- Input con `border-destructive` cuando hay error.
- Mensaje rojo debajo, `text-[11px]`.
- (Opcional) en campos críticos —email, teléfono, documento— mostrar "Válido"
  en verde cuando pasa.

```tsx
const emailError = email.length > 0 && !isValidEmail(email);
const emailValid = email.length > 0 && isValidEmail(email);
```

---

## Dependencias

Instaladas en `apps/web`:

- `react-international-phone` — UI del selector de país + input.
- `libphonenumber-js` — parseo/validación E.164 detrás de `isPhoneValid`.
