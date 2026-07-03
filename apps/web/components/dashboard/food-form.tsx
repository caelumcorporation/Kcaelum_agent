"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ScanLine } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BarcodeScannerModal } from "@/components/dashboard/barcode-scanner-modal";

export type FoodFormValues = {
  name?: string | null;
  category?: string | null;
  calories_per_100g?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sugar_g?: number | null;
  sodium_mg?: number | null;
  saturated_fat_g?: number | null;
  vitamin_d_iu?: number | null;
  vitamin_b12_ug?: number | null;
  iron_mg?: number | null;
  calcium_mg?: number | null;
  magnesium_mg?: number | null;
  zinc_mg?: number | null;
  omega3_g?: number | null;
  visibility?: string | null;
  notes?: string | null;
  is_typical_peruvian?: boolean | null;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  defaults?: FoodFormValues;
  submitLabel: string;
  cancelHref: string;
  error?: string;
};

const categories: { value: string; label: string }[] = [
  { value: "frutas", label: "Frutas" },
  { value: "verduras", label: "Verduras" },
  { value: "tuberculos_andinos", label: "Tubérculos andinos" },
  { value: "cereales", label: "Cereales" },
  { value: "cereales_andinos", label: "Cereales andinos" },
  { value: "legumbres", label: "Legumbres" },
  { value: "carnes", label: "Carnes" },
  { value: "pescados", label: "Pescados y mariscos" },
  { value: "lacteos", label: "Lácteos" },
  { value: "huevos", label: "Huevos" },
  { value: "bebidas", label: "Bebidas" },
  { value: "grasas", label: "Grasas y semillas" },
  { value: "azucares", label: "Azúcares" },
  { value: "comidas_preparadas", label: "Comidas preparadas" },
  { value: "snacks", label: "Snacks" },
  { value: "otros", label: "Otros" },
];

type TabKey = "basico" | "extendido" | "micros" | "visibilidad";

const TABS: { key: TabKey; label: string }[] = [
  { key: "basico", label: "Básico" },
  { key: "extendido", label: "Extendido" },
  { key: "micros", label: "Micros" },
  { key: "visibilidad", label: "Visibilidad" },
];

export function FoodForm({
  action,
  defaults,
  submitLabel,
  cancelHref,
  error,
}: Props) {
  const d = defaults ?? {};
  const num = (v: number | null | undefined) => (v == null ? "" : String(v));
  const [tab, setTab] = useState<TabKey>("basico");

  const formRef = useRef<HTMLFormElement>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanStatus, setScanStatus] = useState<
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "filled"; name: string; wasNew: boolean }
    | { kind: "notFound" }
    | { kind: "error" }
  >({ kind: "idle" });

  // Escribe un valor en un input del form por su atributo name (uncontrolled).
  function setField(name: string, value: string) {
    const el = formRef.current?.elements.namedItem(name) as
      | HTMLInputElement
      | HTMLSelectElement
      | null;
    if (el) el.value = value;
  }

  // Rellena el form con los datos de un alimento (lookup por barcode).
  function fillFromFood(food: Record<string, unknown>) {
    const numField = (k: string) => {
      const v = food[k];
      setField(k, v == null ? "" : String(v));
    };
    if (typeof food.name === "string") setField("name", food.name);
    if (typeof food.category === "string" && food.category) {
      setField("category", food.category);
    }
    [
      "calories_per_100g",
      "protein_g",
      "carbs_g",
      "fat_g",
      "fiber_g",
      "sugar_g",
      "sodium_mg",
      "saturated_fat_g",
      "vitamin_d_iu",
      "vitamin_b12_ug",
      "iron_mg",
      "calcium_mg",
      "magnesium_mg",
      "zinc_mg",
      "omega3_g",
    ].forEach(numField);
  }

  async function handleScan(barcode: string) {
    setScannerOpen(false);
    setScanStatus({ kind: "loading" });
    try {
      const res = await fetch(
        `/api/foods/by-barcode/${encodeURIComponent(barcode)}`,
      );
      const json = (await res.json()) as {
        food: Record<string, unknown> | null;
        wasNew?: boolean;
        notFound?: boolean;
      };
      if (json.notFound || !json.food) {
        setScanStatus({ kind: "notFound" });
        return;
      }
      fillFromFood(json.food);
      setTab("basico");
      setScanStatus({
        kind: "filled",
        name: typeof json.food.name === "string" ? json.food.name : "Producto",
        wasNew: Boolean(json.wasNew),
      });
    } catch {
      setScanStatus({ kind: "error" });
    }
  }

  return (
    <form ref={formRef} action={action} className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-secondary/40 p-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setScannerOpen(true)}
        >
          <ScanLine className="size-4" aria-hidden="true" />
          Escanear código de barras
        </Button>
        {scanStatus.kind === "loading" && (
          <span className="text-sm text-muted-foreground">Buscando producto…</span>
        )}
        {scanStatus.kind === "filled" && (
          <span className="text-sm text-foreground">
            {scanStatus.wasNew ? "Producto nuevo: " : "Encontrado: "}
            <strong>{scanStatus.name}</strong>. Revisa los datos y guarda.
          </span>
        )}
        {scanStatus.kind === "notFound" && (
          <span className="text-sm text-muted-foreground">
            Producto no encontrado. Ingrésalo a mano.
          </span>
        )}
        {scanStatus.kind === "error" && (
          <span className="text-sm text-destructive">
            No se pudo consultar el producto. Intenta de nuevo.
          </span>
        )}
      </div>

      {scannerOpen && (
        <BarcodeScannerModal
          onScan={(code) => void handleScan(code)}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {/* Pestañas. Todos los paneles permanecen montados (hidden) para que
          sus inputs sigan enviándose en el FormData aunque no estén visibles. */}
      <div
        role="tablist"
        aria-label="Secciones del alimento"
        className="flex gap-1 border-b border-border"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={
              "border-b-2 px-4 py-2 text-sm font-medium transition-colors duration-150 " +
              (tab === t.key
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground")
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Básico ── */}
      <div hidden={tab !== "basico"} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nombre del alimento" htmlFor="name" required>
            <Input
              id="name"
              name="name"
              required
              defaultValue={d.name ?? ""}
              placeholder="Quinua cocida"
            />
          </Field>
          <Field label="Categoría" htmlFor="category" required>
            <Select
              id="category"
              name="category"
              defaultValue={d.category ?? ""}
              required
            >
              <option value="">Selecciona…</option>
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="space-y-4 rounded-lg border border-border bg-secondary/40 p-4">
          <legend className="px-2 text-sm font-semibold text-foreground">
            Valores por 100 g
          </legend>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Calorías" htmlFor="calories_per_100g" required>
              <Input
                id="calories_per_100g"
                name="calories_per_100g"
                type="number"
                step="0.1"
                min="0"
                max="900"
                required
                defaultValue={num(d.calories_per_100g)}
                placeholder="120"
              />
            </Field>
            <Field label="Proteína (g)" htmlFor="protein_g">
              <Input
                id="protein_g"
                name="protein_g"
                type="number"
                step="0.1"
                min="0"
                max="100"
                defaultValue={num(d.protein_g)}
              />
            </Field>
            <Field label="Carbohidratos (g)" htmlFor="carbs_g">
              <Input
                id="carbs_g"
                name="carbs_g"
                type="number"
                step="0.1"
                min="0"
                max="100"
                defaultValue={num(d.carbs_g)}
              />
            </Field>
            <Field label="Grasa (g)" htmlFor="fat_g">
              <Input
                id="fat_g"
                name="fat_g"
                type="number"
                step="0.1"
                min="0"
                max="100"
                defaultValue={num(d.fat_g)}
              />
            </Field>
          </div>
        </fieldset>

        <Field label="Notas" htmlFor="notes">
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={d.notes ?? ""}
            placeholder="Equivalencias, preparación habitual, observaciones…"
          />
        </Field>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            name="is_typical_peruvian"
            defaultChecked={d.is_typical_peruvian ?? false}
            className="size-4 rounded border-border text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
          Es un alimento típico peruano
        </label>
      </div>

      {/* ── Extendido ── */}
      <div hidden={tab !== "extendido"} className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Nutrientes adicionales por 100 g. Déjalos vacíos si no los conoces.
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="Fibra (g)" htmlFor="fiber_g">
            <Input
              id="fiber_g"
              name="fiber_g"
              type="number"
              step="0.1"
              min="0"
              max="100"
              defaultValue={num(d.fiber_g)}
            />
          </Field>
          <Field label="Azúcar (g)" htmlFor="sugar_g">
            <Input
              id="sugar_g"
              name="sugar_g"
              type="number"
              step="0.1"
              min="0"
              max="100"
              defaultValue={num(d.sugar_g)}
            />
          </Field>
          <Field label="Grasa saturada (g)" htmlFor="saturated_fat_g">
            <Input
              id="saturated_fat_g"
              name="saturated_fat_g"
              type="number"
              step="0.1"
              min="0"
              max="100"
              defaultValue={num(d.saturated_fat_g)}
            />
          </Field>
          <Field label="Sodio (mg)" htmlFor="sodium_mg">
            <Input
              id="sodium_mg"
              name="sodium_mg"
              type="number"
              step="1"
              min="0"
              max="50000"
              defaultValue={num(d.sodium_mg)}
            />
          </Field>
        </div>
      </div>

      {/* ── Micros ── */}
      <div hidden={tab !== "micros"} className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Micronutrientes por 100 g. Opcionales; útiles para planes deportistas y
          clínicos.
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="Vitamina D (UI)" htmlFor="vitamin_d_iu">
            <Input
              id="vitamin_d_iu"
              name="vitamin_d_iu"
              type="number"
              step="0.1"
              min="0"
              max="100000"
              defaultValue={num(d.vitamin_d_iu)}
            />
          </Field>
          <Field label="Vitamina B12 (µg)" htmlFor="vitamin_b12_ug">
            <Input
              id="vitamin_b12_ug"
              name="vitamin_b12_ug"
              type="number"
              step="0.1"
              min="0"
              max="10000"
              defaultValue={num(d.vitamin_b12_ug)}
            />
          </Field>
          <Field label="Hierro (mg)" htmlFor="iron_mg">
            <Input
              id="iron_mg"
              name="iron_mg"
              type="number"
              step="0.1"
              min="0"
              max="1000"
              defaultValue={num(d.iron_mg)}
            />
          </Field>
          <Field label="Calcio (mg)" htmlFor="calcium_mg">
            <Input
              id="calcium_mg"
              name="calcium_mg"
              type="number"
              step="0.1"
              min="0"
              max="10000"
              defaultValue={num(d.calcium_mg)}
            />
          </Field>
          <Field label="Magnesio (mg)" htmlFor="magnesium_mg">
            <Input
              id="magnesium_mg"
              name="magnesium_mg"
              type="number"
              step="0.1"
              min="0"
              max="10000"
              defaultValue={num(d.magnesium_mg)}
            />
          </Field>
          <Field label="Zinc (mg)" htmlFor="zinc_mg">
            <Input
              id="zinc_mg"
              name="zinc_mg"
              type="number"
              step="0.1"
              min="0"
              max="1000"
              defaultValue={num(d.zinc_mg)}
            />
          </Field>
          <Field label="Omega-3 (g)" htmlFor="omega3_g">
            <Input
              id="omega3_g"
              name="omega3_g"
              type="number"
              step="0.1"
              min="0"
              max="100"
              defaultValue={num(d.omega3_g)}
            />
          </Field>
        </div>
      </div>

      {/* ── Visibilidad ── */}
      <div hidden={tab !== "visibilidad"} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Define quién puede ver este alimento.
        </p>
        <div className="space-y-3">
          <label className="flex items-start gap-3 rounded-lg border border-border p-3">
            <input
              type="radio"
              name="visibility"
              value="private"
              defaultChecked={(d.visibility ?? "private") !== "community"}
              className="mt-0.5 size-4 border-border text-primary"
            />
            <span className="text-sm">
              <span className="font-medium text-foreground">Privado</span>
              <span className="mt-0.5 block text-muted-foreground">
                Solo tú verás este alimento. Aparece en tu selector del Plan
                Generator.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-lg border border-border p-3">
            <input
              type="radio"
              name="visibility"
              value="community"
              defaultChecked={d.visibility === "community"}
              className="mt-0.5 size-4 border-border text-primary"
            />
            <span className="text-sm">
              <span className="font-medium text-foreground">Comunidad</span>
              <span className="mt-0.5 block text-muted-foreground">
                Lo compartes con la red Kcaelum. Otros nutricionistas podrán
                encontrarlo y usarlo.
              </span>
            </span>
          </label>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Link
          href={cancelHref}
          className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          Cancelar
        </Link>
        <Button type="submit" size="default">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}

export const foodCategoryOptions = categories;

export function formatCategory(value: string | null): string {
  if (!value) return "—";
  return categories.find((c) => c.value === value)?.label ?? value;
}
