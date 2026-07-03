"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type CustomFieldItem = {
  id: string;
  name: string;
  fieldType: string;
  options: string[] | null;
  appliesTo: string;
  isRequired: boolean;
  displayOrder: number;
};

const TYPE_LABEL: Record<string, string> = {
  text: "Texto",
  number: "Número",
  select: "Selección",
  date: "Fecha",
  boolean: "Booleano",
};

const APPLIES_TO_LABEL: Record<string, string> = {
  patient: "Paciente",
  consultation: "Consulta",
};

/** Bloque de tipo + opciones controladas (textarea solo si es 'select'). */
function TypeAndOptions({
  idPrefix,
  defaultType,
  defaultOptions,
}: {
  idPrefix: string;
  defaultType: string;
  defaultOptions: string[];
}) {
  const [fieldType, setFieldType] = useState(defaultType);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-field_type`}>Tipo</Label>
          <Select
            id={`${idPrefix}-field_type`}
            name="field_type"
            value={fieldType}
            onChange={(e) => setFieldType(e.target.value)}
          >
            <option value="text">Texto</option>
            <option value="number">Número</option>
            <option value="select">Selección</option>
            <option value="date">Fecha</option>
            <option value="boolean">Booleano</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-applies_to`}>Aplica a</Label>
          <Select
            id={`${idPrefix}-applies_to`}
            name="applies_to"
            defaultValue="patient"
          >
            <option value="patient">Paciente</option>
            <option value="consultation">Consulta</option>
          </Select>
        </div>
      </div>

      {fieldType === "select" ? (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-options`}>Opciones</Label>
          <Textarea
            id={`${idPrefix}-options`}
            name="options"
            rows={4}
            defaultValue={defaultOptions.join("\n")}
            placeholder={"Una opción por línea\nEj. Vegetariano\nVegano"}
          />
          <p className="text-xs text-ink-faint">Una opción por línea.</p>
        </div>
      ) : null}

      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          name="is_required"
          value="1"
          className="size-4 accent-accent"
        />
        Campo requerido
      </label>
    </div>
  );
}

export function CustomFieldsManager({
  fields,
  createAction,
  updateAction,
  deleteAction,
  reorderAction,
}: {
  fields: CustomFieldItem[];
  createAction: (formData: FormData) => void;
  updateAction: (formData: FormData) => void;
  deleteAction: (formData: FormData) => void;
  reorderAction: (formData: FormData) => void;
}) {
  const confirm = useConfirm();
  const confirmedRef = useRef(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const ordered = [...fields].sort((a, b) => a.displayOrder - b.displayOrder);

  // Mismo guard que en otras listas: intercepta el primer submit, confirma y
  // re-dispara. El flag es transitorio entre el OK y requestSubmit().
  const onDeleteSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (confirmedRef.current) {
      confirmedRef.current = false;
      return;
    }
    e.preventDefault();
    const form = e.currentTarget;
    void confirm({
      title: "¿Eliminar este campo?",
      description:
        "Dejará de aparecer en las fichas. Los datos ya capturados no se borran.",
      confirmLabel: "Eliminar",
      variant: "danger",
    }).then((ok) => {
      if (ok) {
        confirmedRef.current = true;
        form.requestSubmit();
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Lista */}
      {ordered.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Aún no tienes campos propios. Crea el primero abajo.
        </p>
      ) : (
        <ul className="space-y-2">
          {ordered.map((f, i) => (
            <li
              key={f.id}
              className="rounded-lg border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-ink">{f.name}</p>
                    <span className="inline-flex items-center rounded-full bg-surface-soft px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-ink-muted">
                      {TYPE_LABEL[f.fieldType] ?? f.fieldType}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                      {APPLIES_TO_LABEL[f.appliesTo] ?? f.appliesTo}
                    </span>
                    {f.isRequired ? (
                      <span className="inline-flex items-center rounded-full bg-accent-glow px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-accent">
                        Requerido
                      </span>
                    ) : null}
                  </div>
                  {f.fieldType === "select" &&
                  f.options &&
                  f.options.length > 0 ? (
                    <p className="mt-1 text-xs text-ink-muted">
                      {f.options.join(" · ")}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  <form action={reorderAction}>
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="direction" value="up" />
                    <Tooltip content="Subir">
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Subir"
                        disabled={i === 0}
                      >
                        <ChevronUp className="size-4" />
                      </Button>
                    </Tooltip>
                  </form>
                  <form action={reorderAction}>
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="direction" value="down" />
                    <Tooltip content="Bajar">
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Bajar"
                        disabled={i === ordered.length - 1}
                      >
                        <ChevronDown className="size-4" />
                      </Button>
                    </Tooltip>
                  </form>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(editing === f.id ? null : f.id)}
                  >
                    {editing === f.id ? "Cerrar" : "Editar"}
                  </Button>
                  <form action={deleteAction} onSubmit={onDeleteSubmit}>
                    <input type="hidden" name="id" value={f.id} />
                    <Tooltip content="Eliminar campo">
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Eliminar campo"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </Tooltip>
                  </form>
                </div>
              </div>

              {editing === f.id ? (
                <form
                  action={updateAction}
                  className="mt-4 space-y-4 border-t border-border pt-4"
                >
                  <input type="hidden" name="id" value={f.id} />
                  <div className="space-y-2">
                    <Label htmlFor={`edit-name-${f.id}`}>Nombre</Label>
                    <Input
                      id={`edit-name-${f.id}`}
                      name="name"
                      defaultValue={f.name}
                      required
                    />
                  </div>
                  <TypeAndOptions
                    idPrefix={`edit-${f.id}`}
                    defaultType={f.fieldType}
                    defaultOptions={f.options ?? []}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="sm">
                      Guardar cambios
                    </Button>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {/* Crear */}
      {showCreate ? (
        <form
          action={createAction}
          className="space-y-4 rounded-lg border border-border bg-surface-soft p-4"
        >
          <h3 className="font-display-sans text-sm font-semibold text-ink">
            Agregar campo
          </h3>
          <div className="space-y-2">
            <Label htmlFor="new-field-name">Nombre</Label>
            <Input
              id="new-field-name"
              name="name"
              placeholder="Ej. Talla de calzado"
              required
            />
          </div>
          <TypeAndOptions
            idPrefix="new-field"
            defaultType="text"
            defaultOptions={[]}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Agregar campo
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setShowCreate(true)}
        >
          <Plus className="size-4" /> Agregar campo
        </Button>
      )}
    </div>
  );
}
