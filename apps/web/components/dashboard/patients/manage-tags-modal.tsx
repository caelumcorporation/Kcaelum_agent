"use client";

import { useState } from "react";
import { Tag, Trash2, X } from "lucide-react";

export type TagDef = { id: string; name: string; color: string | null };

// Paleta discreta v8 para tags (handoff §08 · color picker).
const SWATCHES = [
  "#1F4E3D",
  "#b08d2e",
  "#B3261E",
  "#2A6B53",
  "#5C6BC0",
  "#9A8F76",
] as const;

type Props = {
  tags: TagDef[];
  createTag: (formData: FormData) => Promise<void>;
  deleteTag: (tagId: string) => Promise<void>;
};

export function ManageTagsModal({ tags, createTag, deleteTag }: Props) {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState<string>(SWATCHES[0]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm font-medium text-ink hover:border-foreground"
      >
        <Tag className="size-4" aria-hidden="true" />
        Gestionar tags
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <h2 className="kc-eyebrow">Tags del consultorio</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            <ul className="mb-5 space-y-2">
              {tags.length === 0 ? (
                <li className="text-sm text-ink-muted">Aún no tienes tags.</li>
              ) : (
                tags.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-soft px-3 py-2"
                  >
                    <span className="inline-flex items-center gap-2 text-sm text-ink">
                      <span
                        className="inline-block size-3 rounded-full"
                        style={{ background: t.color ?? "#1F4E3D" }}
                      />
                      {t.name}
                    </span>
                    <form action={deleteTag.bind(null, t.id)}>
                      <button
                        type="submit"
                        aria-label={`Eliminar ${t.name}`}
                        className="rounded p-1 text-ink-muted hover:text-red-600"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </form>
                  </li>
                ))
              )}
            </ul>

            <form action={createTag} className="space-y-3 border-t border-border pt-4">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                  Nuevo tag
                </label>
                <input
                  name="name"
                  required
                  placeholder="Ej. Deportista, Postparto…"
                  className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                  Color
                </span>
                <div className="flex gap-2.5" role="radiogroup" aria-label="Color del tag">
                  {SWATCHES.map((c) => {
                    const selected = color === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Color ${c}`}
                        onClick={() => setColor(c)}
                        className="size-[26px] rounded-[7px] transition-shadow"
                        style={{
                          background: c,
                          boxShadow: selected
                            ? `0 0 0 2px var(--bg-elevated), 0 0 0 4px ${c}`
                            : "none",
                        }}
                      />
                    );
                  })}
                </div>
                <input type="hidden" name="color" value={color} />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  Crear tag
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
