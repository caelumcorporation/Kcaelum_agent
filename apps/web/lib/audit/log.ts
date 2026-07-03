import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = ReturnType<typeof createClient>;

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
};

// Best-effort: si audit_log no existe (migración 0038 pendiente) o falla, no
// rompe la acción del usuario.
export async function writeAuditLog(
  supabase: SupabaseServerClient,
  professionalId: string,
  entry: AuditEntry,
): Promise<void> {
  try {
    await supabase.from("audit_log").insert({
      professional_id: professionalId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      before: entry.before ?? null,
      after: entry.after ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch {
    // swallow
  }
}
