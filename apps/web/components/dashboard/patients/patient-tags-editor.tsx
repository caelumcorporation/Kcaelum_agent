"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import type { TagDef } from "./manage-tags-modal";

type Props = {
  allTags: TagDef[];
  assignedIds: string[];
  assignTag: (tagId: string) => Promise<void>;
  unassignTag: (tagId: string) => Promise<void>;
};

export function PatientTagsEditor({
  allTags,
  assignedIds,
  assignTag,
  unassignTag,
}: Props) {
  const [open, setOpen] = useState(false);
  const assigned = allTags.filter((t) => assignedIds.includes(t.id));
  const available = allTags.filter((t) => !assignedIds.includes(t.id));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {assigned.map((t) => (
        <span
          key={t.id}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{
            background: `${t.color ?? "#1F4E3D"}1f`,
            color: t.color ?? "#1F4E3D",
          }}
        >
          {t.name}
          <button
            type="button"
            aria-label={`Quitar ${t.name}`}
            onClick={() => void unassignTag(t.id)}
            className="hover:opacity-70"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      {available.length > 0 ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[color:var(--border-strong)] px-2 py-0.5 text-[11px] text-ink-muted hover:border-foreground hover:text-ink"
          >
            <Plus className="size-3" /> Tag
          </button>
          {open ? (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute left-0 z-40 mt-1 w-48 rounded-lg border border-border bg-surface p-1 shadow-xl">
                {available.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      void assignTag(t.id);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink hover:bg-surface-soft"
                  >
                    <span
                      className="inline-block size-2.5 rounded-full"
                      style={{ background: t.color ?? "#1F4E3D" }}
                    />
                    {t.name}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
