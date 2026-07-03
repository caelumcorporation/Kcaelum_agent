// Tipos de acción de `agent_actions` que cuentan como "alertas" del inbox.
// Fuente única para el badge del sidebar (layout) y la vista /dashboard/inbox,
// así el contador del sidebar y la lista del inbox usan la MISMA condición.
export const ALERT_TYPES: string[] = [
  "alert_clinical",
  "alert_tca",
  "alert_suplemento_prohibido",
  "alert_plan_change_request",
];
