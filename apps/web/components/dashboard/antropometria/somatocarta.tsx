// Somatocarta Heath-Carter (diferencial vs Almendra): gráfico XY de las
// coordenadas del somatotipo. SVG nativo.
//   X = ecto − endo ∈ [−7, 7]
//   Y = 2·meso − (endo + ecto) ∈ [−7, 11]
// Se dibujan las tres regiones de dominancia (endo/meso/ecto) + zona central,
// el punto del paciente (cruz negra) y el histórico (puntos grises con línea
// conectora). Las fronteras de las 13 categorías del manual son aproximadas:
// la etiqueta exacta de la categoría se calcula con classifySomatotype y se
// muestra en la card de resumen; aquí prima la lectura visual del movimiento.

import {
  SOMATOTYPE_CATEGORY_LABEL,
  type SomatotypeCategory,
} from "@/lib/anthropometry/somatotype";

export type SomatoPoint = {
  endo: number;
  meso: number;
  ecto: number;
  x: number;
  y: number;
  category: SomatotypeCategory;
};

const VB_W = 420;
const VB_H = 420;
const PAD = 36;
const PLOT_W = VB_W - PAD * 2;
const PLOT_H = VB_H - PAD * 2;

const X_LO = -7;
const X_HI = 7;
const Y_LO = -7;
const Y_HI = 11;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const xOf = (x: number) =>
  PAD + ((clamp(x, X_LO, X_HI) - X_LO) / (X_HI - X_LO)) * PLOT_W;
const yOf = (y: number) =>
  PAD + ((Y_HI - clamp(y, Y_LO, Y_HI)) / (Y_HI - Y_LO)) * PLOT_H;

// Polos del triángulo (somatotipos puros, clamp a los ejes).
const POLE_MESO = { x: 0, y: 11 }; // (1,7,1) → Y=12, clamp 11
const POLE_ENDO = { x: -6, y: -6 }; // (7,1,1)
const POLE_ECTO = { x: 6, y: -6 }; // (1,1,7)
const CENTROID = { x: 0, y: 0 };

function pt(p: { x: number; y: number }) {
  return `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`;
}

// Etiquetas aproximadas de las 13 categorías en su posición típica.
const ZONE_LABELS: Array<{ x: number; y: number; cat: SomatotypeCategory }> = [
  { x: 0, y: 1, cat: "central" },
  { x: 0, y: 6.5, cat: "balanced_mesomorph" },
  { x: -2.6, y: 4, cat: "endo_mesomorph" },
  { x: 2.6, y: 4, cat: "ecto_mesomorph" },
  { x: -3, y: 1.8, cat: "mesomorph_endomorph" },
  { x: 3, y: 1.8, cat: "mesomorph_ectomorph" },
  { x: -4, y: -2.6, cat: "balanced_endomorph" },
  { x: 4, y: -2.6, cat: "balanced_ectomorph" },
  { x: -3.4, y: -0.4, cat: "meso_endomorph" },
  { x: 3.4, y: -0.4, cat: "meso_ectomorph" },
  { x: -1.9, y: -5, cat: "ectomorph_endomorph" },
  { x: 1.9, y: -5, cat: "endo_ectomorph" },
  { x: 0, y: -6.2, cat: "endomorph_ectomorph" },
];

export function Somatocarta({
  current,
  history,
}: {
  current: SomatoPoint | null;
  history: SomatoPoint[];
}) {
  // Histórico (cronológico) limitado a 6, incluyendo el actual al final.
  const trail = history.slice(-6);
  const trailPts = trail.map(pt).join(" ");

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h3 className="text-sm font-semibold text-ink">
        Somatocarta (Heath-Carter)
      </h3>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        X = ecto − endo · Y = 2·meso − (endo + ecto)
      </p>

      {current == null && trail.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          Requiere pliegues (tríceps, subescapular, supraespinal, pantorrilla),
          diámetros óseos (húmero, fémur) y perímetros (brazo contraído,
          pantorrilla) en la medición.
        </p>
      ) : (
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="mt-3 w-full"
          role="img"
          aria-label="Somatocarta del paciente"
        >
          {/* Regiones de dominancia: 3 sub-triángulos desde el centroide. */}
          <polygon
            points={`${pt(CENTROID)} ${pt(POLE_ENDO)} ${pt(POLE_MESO)}`}
            fill="#E8A977"
            fillOpacity={0.22}
          />
          <polygon
            points={`${pt(CENTROID)} ${pt(POLE_MESO)} ${pt(POLE_ECTO)}`}
            fill="#A9D6B0"
            fillOpacity={0.28}
          />
          <polygon
            points={`${pt(CENTROID)} ${pt(POLE_ECTO)} ${pt(POLE_ENDO)}`}
            fill="#BBD7F0"
            fillOpacity={0.28}
          />

          {/* Borde del triángulo */}
          <polygon
            points={`${pt(POLE_MESO)} ${pt(POLE_ECTO)} ${pt(POLE_ENDO)}`}
            fill="none"
            stroke="#0002"
            strokeWidth={1}
          />

          {/* Ejes guía (cruz en el origen) */}
          <line x1={xOf(X_LO)} y1={yOf(0)} x2={xOf(X_HI)} y2={yOf(0)} stroke="#0001" />
          <line x1={xOf(0)} y1={yOf(Y_LO)} x2={xOf(0)} y2={yOf(Y_HI)} stroke="#0001" />

          {/* Polos */}
          <text x={xOf(POLE_MESO.x)} y={yOf(POLE_MESO.y) - 6} textAnchor="middle" className="fill-ink-muted" fontSize="10" fontWeight="700">
            MESO
          </text>
          <text x={xOf(POLE_ENDO.x) - 2} y={yOf(POLE_ENDO.y) + 14} textAnchor="middle" className="fill-ink-muted" fontSize="10" fontWeight="700">
            ENDO
          </text>
          <text x={xOf(POLE_ECTO.x) + 2} y={yOf(POLE_ECTO.y) + 14} textAnchor="middle" className="fill-ink-muted" fontSize="10" fontWeight="700">
            ECTO
          </text>

          {/* Etiquetas de zona (aprox.) */}
          {ZONE_LABELS.map((z) => (
            <text
              key={z.cat}
              x={xOf(z.x)}
              y={yOf(z.y)}
              textAnchor="middle"
              className="fill-ink-faint"
              fontSize="6.5"
              fontFamily="monospace"
            >
              {SOMATOTYPE_CATEGORY_LABEL[z.cat]}
            </text>
          ))}

          {/* Trayectoria histórica */}
          {trail.length >= 2 ? (
            <polyline
              points={trailPts}
              fill="none"
              stroke="#999"
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />
          ) : null}
          {trail.slice(0, -1).map((p, i) => (
            <circle key={i} cx={xOf(p.x)} cy={yOf(p.y)} r={3} fill="#bbb" stroke="#888" strokeWidth={1} />
          ))}

          {/* Punto actual (cruz negra) */}
          {current ? (
            <g>
              <title>
                {`Endo ${current.endo} · Meso ${current.meso} · Ecto ${current.ecto} · ${SOMATOTYPE_CATEGORY_LABEL[current.category]}`}
              </title>
              <line x1={xOf(current.x) - 8} y1={yOf(current.y)} x2={xOf(current.x) + 8} y2={yOf(current.y)} stroke="#111" strokeWidth={2.5} />
              <line x1={xOf(current.x)} y1={yOf(current.y) - 8} x2={xOf(current.x)} y2={yOf(current.y) + 8} stroke="#111" strokeWidth={2.5} />
            </g>
          ) : null}
        </svg>
      )}
    </div>
  );
}
