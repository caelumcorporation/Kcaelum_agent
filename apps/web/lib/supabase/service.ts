import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Cliente Supabase con la SECRET KEY (service-role). Bypassa RLS.
//
// Usar SOLO desde endpoints servidor-a-servidor (p. ej. /api/events que
// recibe webhooks del Daily Coach). NUNCA importar este módulo desde un
// Client Component, Server Component que actúa "en nombre del usuario",
// o cualquier ruta accesible directamente desde el navegador sin token de
// servicio.
//
// La SECRET KEY no lleva prefijo NEXT_PUBLIC_, así que Next la deja en el
// bundle de servidor exclusivamente.

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

export function createServiceClient() {
  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error(
      "createServiceClient: faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY",
    );
  }
  return createSupabaseClient(supabaseUrl, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
