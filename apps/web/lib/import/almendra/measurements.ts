// ============================================================
// Re-export del parser de mediciones Fase 1.
//
// El parser vive en `apps/web/lib/import/almendra-measurements.ts` (mergeado en
// main, en uso por la ruta /measurements/import-from-almendra). El wizard v2 lo
// reusa SIN duplicarlo: este archivo solo reexporta para que todos los parsers
// del wizard se importen desde el mismo namespace `lib/import/almendra/`.
// ============================================================

export {
  parseAlmendraPaste,
  KCAELUM_COLUMNS,
  type KcaelumColumn,
  type ParsedRow,
  type ParseResult as MeasurementsParseResult,
} from "@/lib/import/almendra-measurements";
