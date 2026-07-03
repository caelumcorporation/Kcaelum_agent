import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

// Defensa en profundidad (Bloque D): confirma que el paciente pertenece al
// profesional autenticado antes de mutar. La RLS de Postgres ya lo cubre, pero
// esta verificación explícita evita cualquier bypass si una policy fallara.
//
// Devuelve `true` si el paciente existe y es del profesional; `false` si no
// existe o es de otro (misma respuesta: no se filtra "no existe" vs "ajeno").
export async function assertPatientOwnership(
  patientId: string,
  userId: string,
): Promise<boolean> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data, error } = await supabase
    .from("patients")
    .select("professional_id")
    .eq("id", patientId)
    .maybeSingle<{ professional_id: string }>();
  return !error && !!data && data.professional_id === userId;
}
