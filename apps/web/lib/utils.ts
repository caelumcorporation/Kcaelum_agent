import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Etiqueta legible del enum `patients.goal` (packages/types Goal). Fuente única
// para home, listado y perfil. Incluye alias legacy (gain_weight/performance)
// por si quedan filas viejas. Si no hay objetivo, devuelve "—".
const GOAL_LABELS: Record<string, string> = {
  lose_weight: "Bajar de peso",
  gain_muscle: "Ganar músculo",
  maintain: "Mantener",
  health: "Salud",
  sports: "Deporte",
  // Alias legacy tolerados.
  gain_weight: "Subir de peso",
  performance: "Rendimiento",
};

export function formatGoal(goal: string | null | undefined): string {
  if (!goal) return "—";
  return GOAL_LABELS[goal] ?? goal;
}
