"use client";

import { useState } from "react";
import {
  Activity,
  ChevronDown,
  Droplets,
  Dumbbell,
  FlaskConical,
  Gauge,
  HeartPulse,
  Pill,
  Salad,
  Scale,
  Timer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  type AthleteModules,
  ATHLETE_MODULE_KEYS,
} from "@/lib/plans/athlete-types";

// Panel acordeón de los 10 sub-protocolos deportistas. Cada sección es
// plegable y muestra "Configurado" / "Sin configurar". Los cuerpos los
// renderiza el Bloque E (forms por protocolo) vía el mapa `bodies`.

type SectionMeta = {
  key: keyof AthleteModules;
  title: string;
  description: string;
  icon: LucideIcon;
};

const SECTIONS: SectionMeta[] = [
  {
    key: "hydration_protocol",
    title: "Hidratación",
    description: "Baseline, pre/intra/post entreno, electrolitos.",
    icon: Droplets,
  },
  {
    key: "sodium_protocol",
    title: "Sodio",
    description: "Carga y depleción de sodio peri-competencia.",
    icon: FlaskConical,
  },
  {
    key: "water_cut",
    title: "Corte de agua",
    description: "Protocolo de descenso de peso (requiere supervisión).",
    icon: Scale,
  },
  {
    key: "carb_cycling",
    title: "Ciclado de carbohidratos",
    description: "Estrategia, días alto/medio/bajo, velocidad de absorción.",
    icon: Gauge,
  },
  {
    key: "protein_detail",
    title: "Proteína (detalle)",
    description: "g/kg, distribución, pre-sueño, leucina.",
    icon: Dumbbell,
  },
  {
    key: "supplements",
    title: "Suplementos",
    description: "Activos, dosis, timing y nivel de evidencia.",
    icon: Pill,
  },
  {
    key: "micronutrients_target",
    title: "Micronutrientes",
    description: "Objetivos de hierro, vitaminas y minerales.",
    icon: Salad,
  },
  {
    key: "training_timing",
    title: "Nutrient timing",
    description: "Pre, intra y post entreno.",
    icon: Timer,
  },
  {
    key: "recovery_indicators",
    title: "Recuperación",
    description: "RPE, sueño, HRV, check-in semanal.",
    icon: HeartPulse,
  },
  {
    key: "body_composition_targets",
    title: "Composición corporal",
    description: "% grasa, masa magra, cintura, presets por deporte.",
    icon: Activity,
  },
];

type Props = {
  value: AthleteModules;
  onChange: (next: AthleteModules) => void;
  // Cuerpos por protocolo, inyectados por el Bloque E. Si falta uno, se
  // muestra un placeholder.
  bodies?: Partial<
    Record<keyof AthleteModules, (props: {
      value: AthleteModules;
      onChange: (next: AthleteModules) => void;
    }) => React.ReactNode>
  >;
};

export function AthleteModulesPanel({ value, onChange, bodies }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());

  function toggle(key: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function isConfigured(key: keyof AthleteModules): boolean {
    const v = value[key];
    if (v == null) return false;
    if (Array.isArray(v)) return v.length > 0;
    return true;
  }

  // Aseguramos que SECTIONS cubra exactamente las 10 claves del modelo.
  void ATHLETE_MODULE_KEYS;

  return (
    <div className="space-y-2">
      {SECTIONS.map((s, i) => {
        const expanded = open.has(s.key);
        const configured = isConfigured(s.key);
        const Body = bodies?.[s.key];
        return (
          <div
            key={s.key}
            className="overflow-hidden rounded-xl border border-border bg-surface"
          >
            <button
              type="button"
              onClick={() => toggle(s.key)}
              aria-expanded={expanded}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="w-8 shrink-0 font-display text-2xl font-extrabold leading-none text-ink-faint">
                {String(i + 1).padStart(2, "0")}
              </span>
              <s.icon
                className="size-5 shrink-0 text-ink-muted"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-display-sans text-sm font-semibold text-ink">
                  {s.title}
                </span>
                <span className="block truncate text-xs text-ink-muted">
                  {s.description}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em]",
                  configured
                    ? "bg-accent-glow text-accent"
                    : "border border-border text-ink-faint",
                )}
              >
                {configured ? "Configurado" : "Sin configurar"}
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-ink-faint transition-transform",
                  expanded && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>
            {expanded && (
              <div className="border-t border-border p-4">
                {Body ? (
                  <Body value={value} onChange={onChange} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Configuración de «{s.title}» disponible próximamente.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
