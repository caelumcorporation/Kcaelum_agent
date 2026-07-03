"use server";

import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// Scopes soportados hoy. La API pública es de solo lectura.
const VALID_SCOPES = ["patients:read"] as const;

export type CreateApiKeyResult =
  | { ok: true; plaintextKey: string; prefix: string; name: string }
  | { ok: false; error: string };

// Hash que persistimos. NUNCA guardamos el key en claro. Privado a este módulo
// porque un archivo "use server" solo puede exportar async functions (y tipos).
function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

function sanitizeScopes(formData: FormData): string[] {
  const selected = formData
    .getAll("scopes")
    .map((s) => String(s))
    .filter((s): s is (typeof VALID_SCOPES)[number] =>
      (VALID_SCOPES as readonly string[]).includes(s),
    );
  // Si el cliente no marcó ninguno, otorgar el scope base de lectura.
  return selected.length > 0 ? Array.from(new Set(selected)) : ["patients:read"];
}

function parseExpiresAt(formData: FormData): string | null {
  const raw = String(formData.get("expires_at") ?? "").trim();
  if (!raw) return null;
  // El input type="date" entrega YYYY-MM-DD. Lo fijamos al fin del día UTC.
  const d = new Date(`${raw}T23:59:59.999Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

// Crea una clave API. Devuelve el key en claro UNA SOLA VEZ en el resultado
// (no se persiste en claro, no va a la URL ni a logs). El client lo muestra
// y luego ya no se puede recuperar.
export async function createApiKey(
  formData: FormData,
): Promise<CreateApiKeyResult> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, error: "Ponle un nombre a la clave." };

  const scopes = sanitizeScopes(formData);
  const expiresAt = parseExpiresAt(formData);

  // Key: pk_live_ + 32 bytes aleatorios en hex (64 chars). Criptográficamente
  // seguro vía node:crypto.
  const secret = randomBytes(32).toString("hex");
  const plaintextKey = `pk_live_${secret}`;
  const keyHash = hashApiKey(plaintextKey);
  // Prefijo visible para identificar la clave en la lista (sin revelar el resto).
  const prefix = plaintextKey.slice(0, 12);

  const { error } = await supabase.from("professional_api_keys").insert({
    professional_id: user.id,
    name: name.slice(0, 80),
    key_hash: keyHash,
    prefix,
    scopes,
    expires_at: expiresAt,
  });

  if (error) {
    return {
      ok: false,
      error: "No se pudo crear la clave. ¿Aplicaste la migración 0059?",
    };
  }

  revalidatePath("/dashboard/settings");
  return { ok: true, plaintextKey, prefix, name: name.slice(0, 80) };
}

// Revoca (elimina) una clave por id, acotada al profesional autenticado.
export async function revokeApiKey(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  if (id) {
    await supabase
      .from("professional_api_keys")
      .delete()
      .eq("id", id)
      .eq("professional_id", user.id);
  }

  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?tab=api&saved=1");
}
