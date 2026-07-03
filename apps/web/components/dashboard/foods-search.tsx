"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { foodCategoryOptions, formatCategory } from "@/components/dashboard/food-form";

// Resultado de /api/foods/search. Amplio a proposito: los campos extendidos
// se reenvian tal cual al endpoint de import (cache lazy).
export type FoodResult = {
  id?: string;
  name: string;
  category: string;
  calories_per_100g: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  source: string;
  visibility?: string;
  external_id?: string | null;
  external_source_url?: string | null;
  professional_id?: string | null;
  isExternal: boolean;
  [key: string]: unknown;
};

type SearchResponse = {
  results: FoodResult[];
  cached: boolean;
  userId?: string;
};

const SOURCE_FILTERS: { value: string; label: string }[] = [
  { value: "kcaelum", label: "Kcaelum" },
  { value: "peruana", label: "🇵🇪 Tabla Peruana" },
  { value: "usda", label: "🇺🇸 USDA" },
  { value: "off", label: "🌍 Open Food Facts" },
];

// Bases de datos de alimentos multi-país (catálogo fijo, migración 0054).
// El chip "Todas" deja que el servidor use las BDs activas del nutri; al
// elegir bases concretas se envía el parámetro `db` al endpoint de búsqueda.
const FOOD_DATABASES: { code: string; flag: string; name: string }[] = [
  { code: "cenan-pe", flag: "🇵🇪", name: "CENAN" },
  { code: "usda-en-es", flag: "🇺🇸", name: "USDA" },
  { code: "smae-mx", flag: "🇲🇽", name: "SMAE" },
  { code: "inta-cl", flag: "🇨🇱", name: "INTA" },
  { code: "argenfoods", flag: "🇦🇷", name: "ARGENFOODS" },
  { code: "ucuenca-ec", flag: "🇪🇨", name: "UCUENCA" },
  { code: "tcac-co", flag: "🇨🇴", name: "TCAC" },
];

function SourceBadge({
  food,
  userId,
}: {
  food: FoodResult;
  userId: string | null;
}) {
  let label = "Catálogo";
  let className = "bg-secondary text-muted-foreground";

  if (food.isExternal) {
    if (food.source === "usda") {
      label = "🇺🇸 USDA";
      className = "bg-sky-100 text-sky-800";
    } else {
      label = "🌍 OFF";
      className = "bg-orange-100 text-orange-800";
    }
  } else if (userId && food.professional_id === userId) {
    label = "👤 Mío";
    className = "bg-secondary text-foreground";
  } else if (food.visibility === "kcaelum_verified") {
    label = "✓ Verificado";
    className = "bg-accent text-accent-foreground";
  } else if (food.source === "peruana") {
    label = "🇵🇪 INS";
    className = "bg-emerald-100 text-emerald-800";
  } else if (food.visibility === "community") {
    label = "🌍 Comunidad";
    className = "bg-orange-100 text-orange-800";
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${className}`}
    >
      {label}
    </span>
  );
}

export function FoodsSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<FoodResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // Filtros laterales.
  const [sources, setSources] = useState<Set<string>>(new Set());
  // BDs de alimentos a consultar (vacío = BDs activas del nutri por defecto).
  const [dbCodes, setDbCodes] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState("");
  const [visibility, setVisibility] = useState<"all" | "mine" | "community">(
    "all",
  );

  // Estado de import por external_id (clave source:external_id).
  const [importing, setImporting] = useState<Set<string>>(new Set());
  const [imported, setImported] = useState<Set<string>>(new Set());

  const reqId = useRef(0);

  const runSearch = useCallback(async (term: string, dbs: string[]) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const dbParam =
        dbs.length > 0 ? `&db=${encodeURIComponent(dbs.join(","))}` : "";
      const res = await fetch(
        `/api/foods/search?q=${encodeURIComponent(term)}${dbParam}`,
      );
      const json = (await res.json()) as SearchResponse;
      // Ignora respuestas obsoletas (carrera de debounce).
      if (id !== reqId.current) return;
      setResults(json.results ?? []);
      if (json.userId) setUserId(json.userId);
    } catch {
      if (id === reqId.current) setResults([]);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  // Debounce de 350 ms sobre el termino de busqueda. Re-busca también cuando
  // cambian las BDs seleccionadas (el filtrado de base vive en el servidor).
  useEffect(() => {
    const t = setTimeout(() => {
      void runSearch(q.trim(), Array.from(dbCodes));
    }, 350);
    return () => clearTimeout(t);
  }, [q, dbCodes, runSearch]);

  const externalKey = (f: FoodResult) => `${f.source}:${f.external_id}`;

  async function importFood(food: FoodResult) {
    const key = externalKey(food);
    setImporting((prev) => new Set(prev).add(key));
    try {
      const res = await fetch("/api/foods/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(food),
      });
      if (res.ok) {
        setImported((prev) => new Set(prev).add(key));
      }
    } finally {
      setImporting((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  const filtered = useMemo(() => {
    return results.filter((f) => {
      if (sources.size > 0 && !sources.has(f.source)) return false;
      if (category && f.category !== category) return false;
      if (visibility === "mine") {
        if (f.isExternal || f.professional_id !== userId) return false;
      } else if (visibility === "community") {
        if (
          f.isExternal ||
          !["community", "kcaelum_verified", "kcaelum_official"].includes(
            f.visibility ?? "",
          )
        ) {
          return false;
        }
      }
      return true;
    });
  }, [results, sources, category, visibility, userId]);

  function toggleSource(value: string) {
    setSources((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  function toggleDb(code: string) {
    setDbCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      {/* Filtros laterales */}
      <aside className="space-y-6">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Base de datos
          </h3>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDbCodes(new Set())}
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
                dbCodes.size === 0
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-foreground hover:bg-surface-soft hover:text-foreground"
              }`}
            >
              Todas
            </button>
            {FOOD_DATABASES.map((db) => (
              <button
                key={db.code}
                type="button"
                onClick={() => toggleDb(db.code)}
                title={db.name}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
                  dbCodes.has(db.code)
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-foreground hover:bg-surface-soft hover:text-foreground"
                }`}
              >
                <span aria-hidden="true">{db.flag}</span>
                {db.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Origen del resultado
          </h3>
          {/* Mismo patrón de chips que "Base de datos" para no mezclar chips y
              checkboxes en filtros contiguos (E5). Filtra los resultados ya
              cargados por su fuente. */}
          <div className="flex flex-wrap gap-1.5">
            {SOURCE_FILTERS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => toggleSource(s.value)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
                  sources.has(s.value)
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-foreground hover:bg-surface-soft hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Categoría
          </h3>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {foodCategoryOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Visibilidad
          </h3>
          {(
            [
              { value: "all", label: "Todos" },
              { value: "mine", label: "Solo míos" },
              { value: "community", label: "Comunidad" },
            ] as const
          ).map((v) => (
            <label
              key={v.value}
              className="flex items-center gap-2 text-sm text-foreground"
            >
              <input
                type="radio"
                name="visibility"
                checked={visibility === v.value}
                onChange={() => setVisibility(v.value)}
                className="size-4 border-border text-primary"
              />
              {v.label}
            </label>
          ))}
        </div>
      </aside>

      {/* Resultados */}
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar en tu BD, Tabla Peruana, USDA y Open Food Facts…"
            className="pl-9"
          />
        </div>

        {loading && (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-lg border border-border bg-secondary/50"
              />
            ))}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="rounded-lg border border-dashed border-border bg-secondary/50 p-12 text-center text-sm text-muted-foreground">
            {q.trim().length >= 2
              ? "No hay alimentos que coincidan. Prueba con otro término."
              : "Busca por nombre o filtra por origen y base de datos para ver alimentos."}
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((f, i) => {
              const key = externalKey(f);
              const isImporting = importing.has(key);
              const isImported = imported.has(key);
              const isMine = Boolean(
                userId && f.professional_id === userId && f.id,
              );
              return (
                <div
                  key={f.id ?? `${key}:${i}`}
                  className={`kc-card-lift flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4${
                    i < 12 ? " kc-enter-item" : ""
                  }`}
                  style={
                    { "--kc-i": i < 12 ? i : 0 } as React.CSSProperties
                  }
                >
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 font-medium leading-snug text-foreground">
                        {f.name}
                      </span>
                      <SourceBadge food={f} userId={userId} />
                    </div>
                    <p className="mt-2 flex items-baseline gap-1">
                      <span className="font-display text-[26px] font-extrabold leading-none text-foreground">
                        {Number(f.calories_per_100g).toFixed(0)}
                      </span>
                      <span className="font-mono text-[10px] font-normal text-muted-foreground">
                        kcal / 100 g
                      </span>
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                      {formatCategory(f.category)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      P {Number(f.protein_g ?? 0).toFixed(1)} · C{" "}
                      {Number(f.carbs_g ?? 0).toFixed(1)} · G{" "}
                      {Number(f.fat_g ?? 0).toFixed(1)}
                    </p>
                  </div>
                  <div className="border-t border-border pt-3">
                    {f.isExternal ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={isImporting || isImported}
                        onClick={() => void importFood(f)}
                      >
                        {isImported
                          ? "✓ Agregado"
                          : isImporting
                            ? "Agregando…"
                            : "Agregar a mi BD"}
                      </Button>
                    ) : isMine ? (
                      <Link
                        href={`/dashboard/foods/${f.id}/edit`}
                        className="block text-center text-sm font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        Editar
                      </Link>
                    ) : (
                      <span className="block text-center text-xs text-muted-foreground">
                        En tu catálogo
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Card dashed para crear un alimento propio */}
            <Link
              href="/dashboard/foods/new"
              className="kc-card-lift flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[color:var(--border-strong)] bg-secondary/30 p-4 text-center text-muted-foreground transition-colors hover:border-accent hover:text-accent"
            >
              <span className="grid size-10 place-items-center rounded-full border border-border bg-background">
                <Plus className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium">Agregar alimento</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
