"use client";

import { useMemo, useState } from "react";
import Image from "next/image";

// Comparador "antes/después" de la galería: superpone dos fotos en el mismo
// contenedor con un divisor arrastrable (clip-path) para revelar la evolución.
// Por defecto compara la foto más antigua (A, izquierda) con la más reciente
// (B, derecha). Funciona con mouse y touch vía un <input type="range"> invisible
// sobre la imagen. Sin librerías externas.

export type ComparablePhoto = {
  id: string;
  url: string;
  label: string;
  date: string | null;
  /** Clave de orden cronológico (ISO o vacío). */
  sortKey: string;
};

function optionLabel(p: ComparablePhoto): string {
  return [p.label, p.date].filter(Boolean).join(" · ");
}

export function PhotoComparator({ photos }: { photos: ComparablePhoto[] }) {
  // Orden cronológico ascendente (más antigua primero).
  const sorted = useMemo(
    () =>
      [...photos].sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0)),
    [photos],
  );

  const [aId, setAId] = useState(() => sorted[0]?.id ?? "");
  const [bId, setBId] = useState(() => sorted[sorted.length - 1]?.id ?? "");
  // Posición del divisor (0-100): porcentaje del ancho que muestra la foto A.
  const [pos, setPos] = useState(50);

  const photoA = sorted.find((p) => p.id === aId) ?? sorted[0] ?? null;
  const photoB = sorted.find((p) => p.id === bId) ?? sorted[sorted.length - 1] ?? null;

  if (!photoA || !photoB) {
    return (
      <p className="text-sm text-ink-muted">
        Necesitas al menos dos fotos para comparar la evolución.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selectores de foto A / B */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="compare-a"
            className="block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
          >
            Foto A (antes)
          </label>
          <select
            id="compare-a"
            value={aId}
            onChange={(e) => setAId(e.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink"
          >
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="compare-b"
            className="block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
          >
            Foto B (después)
          </label>
          <select
            id="compare-b"
            value={bId}
            onChange={(e) => setBId(e.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink"
          >
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Slider comparativo */}
      <div className="relative mx-auto aspect-[3/4] w-full max-w-md select-none overflow-hidden rounded-xl border border-border bg-surface-soft">
        {/* Capa inferior: foto B (después), visible a la derecha del divisor */}
        <Image
          src={photoB.url}
          alt={`Después · ${photoB.label}`}
          fill
          unoptimized
          sizes="(max-width: 640px) 100vw, 28rem"
          className="object-cover"
        />
        {/* Capa superior: foto A (antes), recortada al ancho del divisor */}
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <Image
            src={photoA.url}
            alt={`Antes · ${photoA.label}`}
            fill
            unoptimized
            sizes="(max-width: 640px) 100vw, 28rem"
            className="object-cover"
          />
        </div>

        {/* Línea del divisor + tirador */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"
          style={{ left: `${pos}%` }}
        >
          <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white bg-black/40 text-[10px] font-bold text-white">
            ↔
          </span>
        </div>

        {/* Etiquetas de fecha en cada esquina */}
        {photoA.date ? (
          <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
            {photoA.date}
          </span>
        ) : null}
        {photoB.date ? (
          <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
            {photoB.date}
          </span>
        ) : null}

        {/* Control invisible (mouse + touch) que arrastra el divisor */}
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Arrastra para comparar antes y después"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
