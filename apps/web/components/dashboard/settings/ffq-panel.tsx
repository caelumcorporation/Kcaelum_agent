import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import {
  createFfqGroup,
  deleteFfqGroup,
  updateFfqGroup,
} from "@/app/(dashboard)/dashboard/settings/ffq-actions";

import { FfqGroupsManager, type FfqGroup } from "./ffq-groups-manager";

// Sección "Formulario de frecuencia de consumo" (FFQ) de Herramientas
// científicas. Server Component autocontenido: lee los grupos (globales +
// propios del nutri) y delega el CRUD a un sub-componente client. Tolerante
// a la migración 0058 no aplicada.
export async function FfqPanel() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // La RLS de ffq_groups ya devuelve globales (professional_id null) + propios.
  const { data, error } = await supabase
    .from("ffq_groups")
    .select("id, professional_id, name, items, is_default")
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    return (
      <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
        El formulario de frecuencia de consumo estará disponible tras aplicar la
        migración (<code className="font-mono">0058</code>).
      </p>
    );
  }

  const uid = user?.id ?? null;
  const groups: FfqGroup[] = (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const proId = typeof r.professional_id === "string" ? r.professional_id : null;
    return {
      id: String(r.id),
      name: typeof r.name === "string" ? r.name : "Sin nombre",
      items: Array.isArray(r.items)
        ? (r.items as unknown[]).map((i) => String(i))
        : [],
      isDefault: Boolean(r.is_default),
      // Solo los grupos propios (no globales) son editables/eliminables.
      owned: proId != null && proId === uid,
    };
  });

  return (
    <FfqGroupsManager
      groups={groups}
      createAction={createFfqGroup}
      updateAction={updateFfqGroup}
      deleteAction={deleteFfqGroup}
    />
  );
}
