"use client";

import { useState } from "react";
import { Globe, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type FfqGroup = {
  id: string;
  name: string;
  items: string[];
  isDefault: boolean;
  owned: boolean;
};

// Editor de la lista de alimentos de un grupo. Serializa a un input oculto
// `items` que leen las server actions (igual patrón que SectionsEditor).
function ItemsEditor({ initial }: { initial: string[] }) {
  const [items, setItems] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");

  const add = () => {
    const v = draft.trim();
    if (!v) return;
    setItems((s) => (s.includes(v) ? s : [...s, v]));
    setDraft("");
  };
  const remove = (i: number) =>
    setItems((s) => s.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <Label>Alimentos del grupo</Label>
      {items.length === 0 ? (
        <p className="text-xs text-ink-faint">Aún no hay alimentos.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((it, i) => (
            <span
              key={`${it}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs text-ink"
            >
              {it}
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-ink-faint hover:text-destructive"
                aria-label={`Quitar ${it}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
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
          placeholder="Ej. quinua"
        />
        <Button type="button" variant="secondary" size="sm" onClick={add}>
          <Plus className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export function FfqGroupsManager({
  groups,
  createAction,
  updateAction,
  deleteAction,
}: {
  groups: FfqGroup[];
  createAction: (formData: FormData) => void;
  updateAction: (formData: FormData) => void;
  deleteAction: (formData: FormData) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-muted">
        Grupos de alimentos del FFQ. Los grupos globales vienen precargados; crea
        los tuyos para adaptarlos a tu práctica. El paciente reporta la
        frecuencia de consumo de cada grupo en su cuestionario.
      </p>

      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Aún no hay grupos. Crea el primero abajo.
        </p>
      ) : (
        <ul className="space-y-2">
          {groups.map((g) => (
            <li
              key={g.id}
              className="rounded-lg border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-ink">{g.name}</p>
                    {!g.owned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-soft px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                        <Globe className="size-2.5" /> Global
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {g.items.length > 0 ? g.items.join(" · ") : "Sin alimentos"}
                  </p>
                </div>
                {g.owned ? (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(editing === g.id ? null : g.id)}
                    >
                      {editing === g.id ? "Cerrar" : "Editar"}
                    </Button>
                    <form action={deleteAction}>
                      <input type="hidden" name="id" value={g.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Eliminar grupo"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </form>
                  </div>
                ) : null}
              </div>

              {g.owned && editing === g.id ? (
                <form
                  action={updateAction}
                  className="mt-4 space-y-4 border-t border-border pt-4"
                >
                  <input type="hidden" name="id" value={g.id} />
                  <div className="space-y-2">
                    <Label htmlFor={`ffq-name-${g.id}`}>Nombre</Label>
                    <Input
                      id={`ffq-name-${g.id}`}
                      name="name"
                      defaultValue={g.name}
                      required
                    />
                  </div>
                  <ItemsEditor initial={g.items} />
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

      {showCreate ? (
        <form
          action={createAction}
          className="space-y-4 rounded-lg border border-border bg-surface-soft p-4"
        >
          <h3 className="font-display-sans text-sm font-semibold text-ink">
            Nuevo grupo
          </h3>
          <div className="space-y-2">
            <Label htmlFor="ffq-new-name">Nombre</Label>
            <Input
              id="ffq-new-name"
              name="name"
              placeholder="Ej. Comida rápida"
              required
            />
          </div>
          <ItemsEditor initial={[]} />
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
              Crear grupo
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
          <Plus className="size-4" /> Nuevo grupo
        </Button>
      )}
    </div>
  );
}
