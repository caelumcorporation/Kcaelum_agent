"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// ── Desconexión de una cuenta OAuth vinculada ───────────────────────────
// Borra la fila del provider para el nutri actual. RLS garantiza que solo
// pueda borrar las suyas (professional_id = auth.uid()).

const VALID_PROVIDERS = new Set(["google", "zoom", "paypal", "outlook"]);

function back(query: string): never {
  redirect(`/dashboard/settings?tab=apps&${query}`);
}

export async function disconnectOAuth(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const provider = formData.get("provider");
  if (typeof provider !== "string" || !VALID_PROVIDERS.has(provider)) {
    back("error=Proveedor%20no%20v%C3%A1lido");
  }

  const { error } = await supabase
    .from("professional_oauth_connections")
    .delete()
    .eq("professional_id", user.id)
    .eq("provider", provider as string);

  if (error) {
    console.error("[settings/disconnectOAuth]", error);
    back("error=No%20se%20pudo%20desconectar%20la%20cuenta");
  }

  revalidatePath("/dashboard/settings");
  back("saved=1");
}
