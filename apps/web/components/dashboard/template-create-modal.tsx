"use client";

import { useState } from "react";
import { FilePlus, X, Globe, Lock } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { createEmptyTemplate } from "@/app/(dashboard)/dashboard/templates/actions";

type Visibility = "private" | "public";

const FORMATS: { value: string; label: string }[] = [
  { value: "flexible", label: "Flexible" },
  { value: "intercambios", label: "Intercambios" },
  { value: "carb_cycling", label: "Carb cycling" },
  { value: "equivalencias", label: "Equivalencias" },
];

// Modal "+ Nueva plantilla" del índice de plantillas. Crea una plantilla vacía
// (sin comidas) que el nutri completa luego al aplicarla a un paciente. Usa la
// server action createEmptyTemplate.
export function TemplateCreateModal() {
  const [open, setOpen] = useState(false);
  const [visibility, setVisibility] = useState<Visibility>("private");

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="primary" size="default">
        <FilePlus aria-hidden="true" /> Nueva plantilla
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_30px_80px_-12px_rgba(26,23,20,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <p className="kc-eyebrow mb-1">Plantillas</p>
                <h2 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
                  Nueva plantilla
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-soft hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-5" />
              </button>
            </div>

            <form action={createEmptyTemplate} className="px-6 py-5">
              <input type="hidden" name="is_public" value={visibility === "public" ? "1" : "0"} />

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Título</Label>
                  <Input
                    id="title"
                    name="title"
                    required
                    maxLength={120}
                    placeholder="Ej. Bajada controlada"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="format">Formato</Label>
                    <Select id="format" name="format" defaultValue="flexible">
                      {FORMATS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="total_calories">Kcal (opcional)</Label>
                    <Input
                      id="total_calories"
                      name="total_calories"
                      type="number"
                      min={0}
                      max={10000}
                      inputMode="numeric"
                      placeholder="1850"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Descripción (opcional)</Label>
                  <Textarea
                    id="description"
                    name="description"
                    rows={2}
                    maxLength={400}
                    placeholder="Para qué casos sirve esta plantilla…"
                  />
                </div>

                <div className="space-y-2">
                  <span className="kc-eyebrow block">Visibilidad</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          key: "private" as const,
                          label: "Privada",
                          desc: "Solo tú la usas",
                          icon: Lock,
                        },
                        {
                          key: "public" as const,
                          label: "Pública",
                          desc: "Visible para la comunidad",
                          icon: Globe,
                        },
                      ]
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const selected = visibility === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setVisibility(opt.key)}
                          className={cn(
                            "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors",
                            selected
                              ? "border-accent bg-accent-glow"
                              : "border-border bg-surface hover:border-ink-faint",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-5",
                              selected ? "text-accent" : "text-ink-muted",
                            )}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-medium text-ink">
                            {opt.label}
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
                            {opt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                >
                  Cancelar
                </button>
                <Button type="submit" variant="primary" size="sm">
                  Crear plantilla →
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
