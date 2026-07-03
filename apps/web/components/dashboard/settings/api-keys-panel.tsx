import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import { createApiKey, revokeApiKey } from "@/app/(dashboard)/dashboard/settings/api-keys-actions";

import { ApiKeysManager, type ApiKeyRow } from "./api-keys-manager";

// Panel autocontenido de Claves API. Async Server Component: lista las claves
// del nutri (solo prefix + nombre + scopes + last_used + estado) y delega la
// interactividad (crear/revocar) al sub-componente client ApiKeysManager.
// Tolerante a la migración 0059 no aplicada.
export async function ApiKeysPanel({ userId }: { userId: string }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("professional_api_keys")
    .select("id, name, prefix, scopes, last_used_at, expires_at, created_at")
    .eq("professional_id", userId)
    .order("created_at", { ascending: false });

  const migrationMissing = Boolean(error);

  const keys: ApiKeyRow[] = Array.isArray(data)
    ? data.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id),
          name: typeof r.name === "string" ? r.name : "Sin nombre",
          prefix: typeof r.prefix === "string" ? r.prefix : "",
          scopes: Array.isArray(r.scopes)
            ? (r.scopes as unknown[]).map((s) => String(s))
            : [],
          last_used_at:
            typeof r.last_used_at === "string" ? r.last_used_at : null,
          expires_at: typeof r.expires_at === "string" ? r.expires_at : null,
          created_at: typeof r.created_at === "string" ? r.created_at : null,
        };
      })
    : [];

  return (
    <div className="space-y-8">
      <section
        className="kc-enter-item space-y-5 rounded-xl border border-border bg-card p-6"
        style={{ "--kc-i": 0 } as React.CSSProperties}
      >
        <header>
          <p className="kc-eyebrow mb-2">Integraciones</p>
          <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
            Claves API
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Genera claves para consumir la API pública de KCAELUM (p. ej. listar
            tus pacientes desde tus propios sistemas).
          </p>
        </header>

        {migrationMissing ? (
          <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
            Las claves API estarán disponibles tras aplicar la migración (
            <code className="font-mono">0059</code>).
          </p>
        ) : (
          <ApiKeysManager
            keys={keys}
            createAction={createApiKey}
            revokeAction={revokeApiKey}
          />
        )}
      </section>
    </div>
  );
}
