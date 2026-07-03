"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function normalizeSlug(input: string | null): string | null {
  if (!input) return null;
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function updateProfile(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Tab desde el que se envió el form, para redirigir de vuelta a él.
  const rawTab = str(formData, "_tab");
  const tab = rawTab ?? "reservas";

  const fullName = str(formData, "full_name");
  if (!fullName) {
    redirect(
      `/dashboard/settings?tab=${tab}&error=` +
        encodeURIComponent("El nombre es obligatorio."),
    );
  }

  const rawSlug = str(formData, "public_slug");
  const slug = normalizeSlug(rawSlug);
  if (rawSlug && !slug) {
    redirect(
      `/dashboard/settings?tab=${tab}&error=` +
        encodeURIComponent(
          "El enlace público no es válido. Usa letras, números y guiones.",
        ),
    );
  }

  // Branding del PDF (migración 0010).
  const VALID_THEMES = new Set(["editorial_dark", "clinical_light"]);
  const rawTheme = str(formData, "pdf_theme");
  const pdfTheme =
    rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : "editorial_dark";

  const rawAccent = str(formData, "pdf_accent_color");
  // Valida hex #RRGGBB; si no, cae al default dorado.
  const pdfAccent =
    rawAccent && /^#[0-9a-fA-F]{6}$/.test(rawAccent)
      ? rawAccent.toUpperCase()
      : "#C8A24B";

  const pdfTagline = str(formData, "pdf_tagline");

  const payload = {
    full_name: fullName,
    specialty: str(formData, "specialty") ?? "nutricionista",
    // `phone` quedó deprecado: el form lo fusionó con WhatsApp. No se incluye en
    // el payload para no sobrescribir el dato histórico de la columna.
    whatsapp_number: str(formData, "whatsapp_number"),
    bio: str(formData, "bio"),
    country: str(formData, "country") ?? "PE",
    city: str(formData, "city"),
    professional_license: str(formData, "professional_license"),
    public_slug: slug,
    pdf_theme: pdfTheme,
    pdf_accent_color: pdfAccent,
    pdf_tagline: pdfTagline,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("professionals")
    .update(payload)
    .eq("id", user.id);

  if (error) {
    // 23505 = unique_violation. En esta tabla el único campo único editable
    // desde aquí es public_slug, así que se asume que choca por slug ocupado.
    if (error.code === "23505") {
      redirect(
        `/dashboard/settings?tab=${tab}&error=` +
          encodeURIComponent("Ese enlace público ya está en uso. Elige otro."),
      );
    }
    console.error("[settings/updateProfile]", error);
    redirect(
      `/dashboard/settings?tab=${tab}&error=` +
        encodeURIComponent("No se pudo guardar. Inténtalo de nuevo."),
    );
  }

  revalidatePath("/dashboard/settings");
  redirect(`/dashboard/settings?tab=${tab}&saved=1`);
}

// Autoguardado silencioso del perfil profesional: persiste el núcleo de campos
// (nombre, bio, etc.) sin redirigir. El slug público se guarda aparte y tolera
// la colisión de unicidad (23505): si está ocupado, supabase-js devuelve error
// sin lanzar y se ignora, de modo que el resto del perfil igual queda guardado.
export async function autosaveProfile(
  formData: FormData,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado.");

  const fullName = str(formData, "full_name");
  // Nombre obligatorio: sin él no autoguardamos (no es error duro).
  if (!fullName) return { savedAt: new Date().toISOString() };

  const VALID_THEMES = new Set(["editorial_dark", "clinical_light"]);
  const rawTheme = str(formData, "pdf_theme");
  const pdfTheme =
    rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : "editorial_dark";
  const rawAccent = str(formData, "pdf_accent_color");
  const pdfAccent =
    rawAccent && /^#[0-9a-fA-F]{6}$/.test(rawAccent)
      ? rawAccent.toUpperCase()
      : "#C8A24B";

  const payload = {
    full_name: fullName,
    specialty: str(formData, "specialty") ?? "nutricionista",
    whatsapp_number: str(formData, "whatsapp_number"),
    bio: str(formData, "bio"),
    country: str(formData, "country") ?? "PE",
    city: str(formData, "city"),
    professional_license: str(formData, "professional_license"),
    pdf_theme: pdfTheme,
    pdf_accent_color: pdfAccent,
    pdf_tagline: str(formData, "pdf_tagline"),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase
    .from("professionals")
    .update(payload)
    .eq("id", user.id);
  if (error) throw new Error("No se pudo guardar el perfil.");

  // Slug aparte; ignora unique_violation (slug ocupado) y slug inválido.
  const slug = normalizeSlug(str(formData, "public_slug"));
  if (slug) {
    await supabase
      .from("professionals")
      .update({ public_slug: slug })
      .eq("id", user.id);
  }

  return { savedAt: new Date().toISOString() };
}
