import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = ReturnType<typeof createClient>;

type MigrationCheck = {
  migration: string;
  label: string;
  table: string;
  column?: string;
};

// Probes ligeros: intentamos un select head a una tabla/columna que solo existe
// si la migración fue aplicada. Si Postgres devuelve error (42P01 tabla / 42703
// columna), la marcamos como pendiente. No lanza: degrada con warning.
const CHECKS: MigrationCheck[] = [
  { migration: "0028", label: "branding extendido", table: "professionals", column: "accent_color" },
  { migration: "0032", label: "consultas", table: "consultations" },
  { migration: "0033", label: "pagos", table: "payments" },
  { migration: "0036", label: "log de WhatsApp", table: "whatsapp_outbound_log" },
  { migration: "0037", label: "tags de pacientes", table: "patient_tag_assignments" },
  { migration: "0038", label: "audit log", table: "audit_log" },
  { migration: "0039", label: "archivado de pacientes", table: "patients", column: "archived_at" },
  { migration: "0040", label: "onboarding del nutri", table: "professionals", column: "onboarded_at" },
  { migration: "0042", label: "consentimiento del paciente", table: "patients", column: "consent_accepted_at" },
];

export type MissingMigration = { migration: string; label: string };

// Sin cache() — el gating debe ejecutarse en cada request para detectar
// migraciones recién aplicadas sin esperar a un nuevo deploy.
export async function verifyRequiredColumns(
  supabase: SupabaseServerClient,
): Promise<MissingMigration[]> {
  const missing: MissingMigration[] = [];

  await Promise.all(
    CHECKS.map(async (c) => {
      // Si la migración agrega una columna a tabla existente, probamos la
      // columna. Si crea una tabla nueva, usamos "*" para no asumir que
      // existe una columna llamada "id" (ej. 0037 patient_tag_assignments
      // tiene PK compuesta (patient_id, tag_id) sin columna id).
      const probe = c.column ?? "*";
      const { error } = await supabase
        .from(c.table)
        .select(probe, { head: true, count: "exact" })
        .limit(1);
      if (error) {
        // Solo marcamos como pendiente si el error es de schema (tabla o
        // columna inexistente). Otros errores (permisos, red, RLS) NO deben
        // disparar el banner — se loggean y se ignoran.
        const code = (error as { code?: string }).code;
        if (code === "42P01" || code === "42703") {
          missing.push({ migration: c.migration, label: c.label });
        } else {
          console.warn(
            `[db] check ${c.migration} (${c.table}) falló con error no-schema:`,
            error,
          );
        }
      }
    }),
  );

  if (missing.length > 0) {
    console.warn(
      `[db] migraciones pendientes: ${missing
        .map((m) => `${m.migration} (${m.label})`)
        .join(", ")}. Aplícalas en Supabase → SQL Editor.`,
    );
  }

  // Orden estable por número de migración.
  return missing.sort((a, b) => a.migration.localeCompare(b.migration));
}
