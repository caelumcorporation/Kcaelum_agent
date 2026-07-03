// Barrel de la carpeta plan-builder/. Mantiene compatibilidad con los imports
// existentes (`@/components/dashboard/plan-builder`) tras mover el builder de
// intercambios a esta carpeta.

export { PlanBuilder } from "./builder-intercambios";
export type {
  ExchangeGroup,
  FoodOption,
  ExchangePortion,
  PlanTargets,
} from "./builder-intercambios";

export { PlanBuilderSidebar } from "./sidebar";
export * from "./types";
