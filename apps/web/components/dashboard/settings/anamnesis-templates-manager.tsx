"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Star, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export type AnamnesisTemplate = {
  id: string;
  name: string;
  kind: string | null;
  sections: string[];
  is_default: boolean;
};

const KIND_LABEL: Record<string, string> = {
  first_visit: "Primera consulta",
  followup: "Seguimiento",
  custom: "Personalizada",
};

function SectionsEditor({ initial }: { initial: string[] }) {
  const [sections, setSections] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");

  const add = () => {
    const v = draft.trim();
    if (!v) return;
    setSections((s) => [...s, v]);
    setDraft("");
  };
  const remove = (i: number) =>
    setSections((s) => s.filter((_, idx) => idx !== i));
  const move = (i: number, dir: -1 | 1) =>
    setSections((s) => {
      const next = [...s];
      const j = i + dir;
      if (j < 0 || j >= next.length) return s;
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  return (
    <div className="space-y-2">
      <input type="hidden" name="sections" value={JSON.stringify(sections)} />
      <Label>Secciones / preguntas</Label>
      {sections.length === 0 ? (
        <p className="text-xs text-ink-faint">Aún no hay secciones.</p>
      ) : (
        <ul className="space-y-1.5">
          {sections.map((s, i) => (
            <li
              key={`${s}-${i}`}
              className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <span className="flex-1 text-sm text-ink">{s}</span>
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                className="text-ink-faint hover:text-ink disabled:opacity-30"
                aria-label="Subir"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === sections.length - 1}
                className="text-ink-faint hover:text-ink disabled:opacity-30"
                aria-label="Bajar"
              >
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-ink-faint hover:text-destructive"
                aria-label="Eliminar sección"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Ej. Historia familiar de diabetes"
        />
        <Button type="button" variant="secondary" size="sm" onClick={add}>
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export function AnamnesisTemplatesManager({
  templates,
  createAction,
  updateAction,
  deleteAction,
  setDefaultAction,
}: {
  templates: AnamnesisTemplate[];
  createAction: (formData: FormData) => void;
  updateAction: (formData: FormData) => void;
  deleteAction: (formData: FormData) => void;
  setDefaultAction: (formData: FormData) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      {/* Lista */}
      {templates.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Aún no tienes plantillas de anamnesis. Crea la primera abajo.
        </p>
      ) : (
        <ul className="space-y-2">
          {templates.map((t) => (
            <li
              key={t.id}
              className="rounded-lg border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-ink">{t.name}</p>
                    {t.is_default ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-glow px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-accent">
                        <Star className="size-2.5 fill-accent" /> Default
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {t.kind ? (KIND_LABEL[t.kind] ?? t.kind) : "—"} ·{" "}
                    {t.sections.length}{" "}
                    {t.sections.length === 1 ? "sección" : "secciones"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {!t.is_default ? (
                    <form action={setDefaultAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="kind" value={t.kind ?? ""} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Marcar como default"
                      >
                        <Star className="size-4" />
                      </Button>
                    </form>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(editing === t.id ? null : t.id)}
                  >
                    {editing === t.id ? "Cerrar" : "Editar"}
                  </Button>
                  <form action={deleteAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar plantilla"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </form>
                </div>
              </div>

              {editing === t.id ? (
                <form
                  action={updateAction}
                  className="mt-4 space-y-4 border-t border-border pt-4"
                >
                  <input type="hidden" name="id" value={t.id} />
                  <div className="space-y-2">
                    <Label htmlFor={`name-${t.id}`}>Nombre</Label>
                    <Input
                      id={`name-${t.id}`}
                      name="name"
                      defaultValue={t.name}
                      required
                    />
                  </div>
                  <SectionsEditor initial={t.sections} />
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
            Nueva plantilla
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-name">Nombre</Label>
              <Input
                id="new-name"
                name="name"
                placeholder="Ej. Primera consulta deportiva"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-kind">Tipo</Label>
              <Select id="new-kind" name="kind" defaultValue="first_visit">
                <option value="first_visit">Primera consulta</option>
                <option value="followup">Seguimiento</option>
                <option value="custom">Personalizada</option>
              </Select>
            </div>
          </div>
          <SectionsEditor initial={[]} />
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
              Crear plantilla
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
          <Plus className="size-4" /> Nueva plantilla
        </Button>
      )}
    </div>
  );
}
