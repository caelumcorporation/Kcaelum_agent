"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { formatRecipeCategory } from "@/components/dashboard/recipe-form";

// Modal para elegir una receta y expandir sus ingredientes como items de una
// comida del plan. Al elegir, hace fetch de /api/recipes/[id] y entrega los
// items ya mapeados a la forma de meal_items vía onPick.

export type PickedRecipeItem = {
  food_id: string | null;
  custom_name: string | null;
  quantity_g: number;
  household_measure: string | null;
};

type RecipeResult = {
  id: string;
  name: string;
  category: string;
  servings: number | null;
  visibility: string;
};

type Props = {
  onPick: (recipeName: string, items: PickedRecipeItem[]) => void;
  onClose: () => void;
};

export function RecipePickerModal({ onPick, onClose }: Props) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<RecipeResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState<string | null>(null);
  const reqId = useRef(0);

  const runSearch = useCallback(async (term: string) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/recipes/search?q=${encodeURIComponent(term)}`,
      );
      const json = (await res.json()) as { results: RecipeResult[] };
      if (id !== reqId.current) return;
      setResults(json.results ?? []);
    } catch {
      if (id === reqId.current) setResults([]);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void runSearch(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q, runSearch]);

  async function pick(r: RecipeResult) {
    setPicking(r.id);
    try {
      const res = await fetch(`/api/recipes/${r.id}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        name: string;
        items: PickedRecipeItem[];
      };
      onPick(json.name, json.items ?? []);
      onClose();
    } finally {
      setPicking(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Elegir receta"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold text-foreground">
            Agregar receta
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar receta…"
              className="pl-9"
              autoFocus
            />
          </div>

          <ul className="max-h-72 space-y-1 overflow-auto">
            {loading && (
              <li className="px-2 py-2 text-sm text-muted-foreground">
                Buscando…
              </li>
            )}
            {!loading && results.length === 0 && (
              <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                No hay recetas. Crea una en la sección Recetas.
              </li>
            )}
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={picking !== null}
                  onClick={() => void pick(r)}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary disabled:opacity-50"
                >
                  <span className="truncate font-medium text-foreground">
                    {r.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {picking === r.id
                      ? "Agregando…"
                      : formatRecipeCategory(r.category)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
