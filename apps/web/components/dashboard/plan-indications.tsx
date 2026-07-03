import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

// Sección "Indicaciones clínicas" del plan. Server component: cada acción
// (agregar / eliminar / cargar plantilla) pasa por una server action ya
// enlazada con patientId/planId desde la página.

export type Indication = {
  id: string;
  type: string;
  title: string | null;
  content: string;
  order_index: number;
};

export const INDICATION_TYPES: { value: string; label: string }[] = [
  { value: "horarios", label: "Horarios y frecuencia" },
  { value: "reglas", label: "Reglas no negociables" },
  { value: "digestion", label: "Digestión / hábitos" },
  { value: "hidratacion", label: "Hidratación" },
  { value: "suplementos", label: "Suplementos" },
  { value: "recovery", label: "Recuperación" },
  { value: "vino_alcohol", label: "Vino / alcohol" },
  { value: "trasnoche", label: "Trasnoche" },
  { value: "consulta", label: "Próxima consulta / contacto" },
  { value: "otros", label: "Otros" },
];

export function indicationTypeLabel(type: string): string {
  return INDICATION_TYPES.find((t) => t.value === type)?.label ?? type;
}

type Props = {
  indications: Indication[];
  addAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
  loadTemplateAction: () => Promise<void>;
};

export function PlanIndications({
  indications,
  addAction,
  deleteAction,
  loadTemplateAction,
}: Props) {
  const sorted = [...indications].sort(
    (a, b) => a.order_index - b.order_index,
  );

  return (
    <section className="space-y-4 rounded-lg border border-border bg-background p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Indicaciones clínicas
          </h2>
          <p className="text-xs text-muted-foreground">
            Aparecen en el PDF y en el enlace compartible del plan.
          </p>
        </div>
        {sorted.length === 0 && (
          <form action={loadTemplateAction}>
            <Button type="submit" variant="outline" size="sm">
              Cargar plantilla estándar
            </Button>
          </form>
        )}
      </div>

      {sorted.length > 0 && (
        <ul className="space-y-2">
          {sorted.map((ind) => (
            <li
              key={ind.id}
              className="flex items-start justify-between gap-3 rounded-md border border-border bg-secondary/30 p-3"
            >
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {indicationTypeLabel(ind.type)}
                </span>
                {ind.title && (
                  <p className="mt-1 text-sm font-medium text-foreground">
                    {ind.title}
                  </p>
                )}
                <p className="mt-0.5 whitespace-pre-line text-sm text-foreground">
                  {ind.content}
                </p>
              </div>
              <form action={deleteAction}>
                <input type="hidden" name="id" value={ind.id} />
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  aria-label="Eliminar indicación"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {/* Form para agregar una indicación */}
      <form
        action={addAction}
        className="space-y-3 rounded-md border border-dashed border-border p-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="ind_type" className="text-xs text-muted-foreground">
              Tipo
            </Label>
            <Select id="ind_type" name="type" defaultValue="reglas">
              {INDICATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ind_title" className="text-xs text-muted-foreground">
              Título (opcional)
            </Label>
            <Input id="ind_title" name="title" placeholder="Ej. Reglas no negociables" />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="ind_content" className="text-xs text-muted-foreground">
            Contenido
          </Label>
          <Textarea
            id="ind_content"
            name="content"
            rows={2}
            required
            placeholder="Escribe la indicación…"
          />
        </div>
        <input type="hidden" name="order_index" value={sorted.length} />
        <div className="flex justify-end">
          <Button type="submit" size="sm">
            <Plus aria-hidden="true" />
            Agregar indicación
          </Button>
        </div>
      </form>
    </section>
  );
}
