"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

// ── Helpers compartidos ─────────────────────────────────────────────
function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function intOrNull(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function ok(tab: string): never {
  revalidatePath("/dashboard/settings");
  redirect(`/dashboard/settings?tab=${tab}&saved=1`);
}

function fail(tab: string, message: string): never {
  redirect(
    `/dashboard/settings?tab=${tab}&error=${encodeURIComponent(message)}`,
  );
}

// ── Tab "Mi marca" ──────────────────────────────────────────────────
const VALID_THEMES = new Set(["cream", "dark"]);
const VALID_FONTS = new Set([
  "big-shoulders",
  "fraunces",
  "editorial-new",
  "dm-serif",
]);

export async function updateBranding(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const rawAccent = str(formData, "accent_color");
  const accentColor =
    rawAccent && /^#[0-9a-fA-F]{6}$/.test(rawAccent)
      ? rawAccent.toUpperCase()
      : "#1F4E3D";

  const rawTheme = str(formData, "app_theme");
  const appTheme = rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : "cream";

  const rawFont = str(formData, "display_font");
  const displayFont =
    rawFont && VALID_FONTS.has(rawFont) ? rawFont : "big-shoulders";

  const payload = {
    brand_name: str(formData, "brand_name"),
    logo_url: str(formData, "logo_url"),
    photo_url: str(formData, "photo_url"),
    accent_color: accentColor,
    app_theme: appTheme,
    display_font: displayFont,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("professionals")
    .update(payload)
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updateBranding]", error);
    fail(
      "marca",
      "No se pudo guardar la marca. Puede que falten migraciones (0028).",
    );
  }
  ok("marca");
}

// Autoguardado de "Mi marca" (E1): misma persistencia que updateBranding pero
// sin redirect, devolviendo la marca de tiempo para el <AutosaveIndicator>.
export async function autosaveBranding(
  formData: FormData,
): Promise<{ savedAt: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado.");

  const rawAccent = str(formData, "accent_color");
  const accentColor =
    rawAccent && /^#[0-9a-fA-F]{6}$/.test(rawAccent)
      ? rawAccent.toUpperCase()
      : "#1F4E3D";
  const rawTheme = str(formData, "app_theme");
  const appTheme = rawTheme && VALID_THEMES.has(rawTheme) ? rawTheme : "cream";
  const rawFont = str(formData, "display_font");
  const displayFont =
    rawFont && VALID_FONTS.has(rawFont) ? rawFont : "big-shoulders";

  const { error } = await supabase
    .from("professionals")
    .update({
      brand_name: str(formData, "brand_name"),
      logo_url: str(formData, "logo_url"),
      photo_url: str(formData, "photo_url"),
      accent_color: accentColor,
      app_theme: appTheme,
      display_font: displayFont,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/autosaveBranding]", error);
    throw new Error("No se pudo guardar la marca.");
  }
  revalidatePath("/dashboard/settings");
  return { savedAt: new Date().toISOString() };
}

// ── Tab "Apps vinculadas" ───────────────────────────────────────────
const VALID_VIDEO = new Set(["meet", "zoom", "whereby", "jitsi"]);

export async function updateVideoApp(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const raw = str(formData, "default_video_app");
  const app = raw && VALID_VIDEO.has(raw) ? raw : "meet";

  const { error } = await supabase
    .from("professionals")
    .update({ default_video_app: app, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updateVideoApp]", error);
    fail("apps", "No se pudo guardar. Puede que falten migraciones (0028).");
  }
  ok("apps");
}

// ── Tab "Pagos y tarifas" ───────────────────────────────────────────
const VALID_PAYMENTS = ["cash", "yape", "plin", "card", "transfer"] as const;

export async function updatePayments(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const methods = VALID_PAYMENTS.filter(
    (m) => formData.get(`payment_${m}`) === "on",
  );

  const pricing = {
    first: intOrNull(formData, "price_first") ?? 0,
    control: intOrNull(formData, "price_control") ?? 0,
    home: intOrNull(formData, "price_home") ?? 0,
    questionnaire: intOrNull(formData, "price_questionnaire") ?? 0,
  };

  const { error } = await supabase
    .from("professionals")
    .update({
      accepted_payment_methods: methods,
      consultation_pricing: pricing,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updatePayments]", error);
    fail("pagos", "No se pudo guardar. Puede que falten migraciones (0029).");
  }
  ok("pagos");
}

// ── Tab "Legal" ─────────────────────────────────────────────────────
const VALID_LANGS = new Set(["es", "en"]);

export async function updateLegal(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const rawLang = str(formData, "patient_language");
  const lang = rawLang && VALID_LANGS.has(rawLang) ? rawLang : "es";

  const { error } = await supabase
    .from("professionals")
    .update({
      legal_disclaimer: str(formData, "legal_disclaimer"),
      patient_language: lang,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    console.error("[settings/updateLegal]", error);
    fail("legal", "No se pudo guardar. Puede que falten migraciones (0028).");
  }
  ok("legal");
}

// ── Tab "Sedes" ─────────────────────────────────────────────────────
export async function addLocation(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = str(formData, "name");
  if (!name) {
    fail("sedes", "El nombre de la sede es obligatorio.");
  }

  const { error } = await supabase.from("professional_locations").insert({
    professional_id: user.id,
    name,
    address: str(formData, "address"),
    maps_url: str(formData, "maps_url"),
  });

  if (error) {
    console.error("[settings/addLocation]", error);
    fail("sedes", "No se pudo agregar. Puede que falten migraciones (0029).");
  }
  ok("sedes");
}

export async function deleteLocation(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = str(formData, "id");
  if (!id) fail("sedes", "Sede no válida.");

  const { error } = await supabase
    .from("professional_locations")
    .delete()
    .eq("id", id)
    .eq("professional_id", user.id);

  if (error) {
    console.error("[settings/deleteLocation]", error);
    fail("sedes", "No se pudo eliminar la sede.");
  }
  ok("sedes");
}

// ── Tab "Plantillas WhatsApp" ───────────────────────────────────────
export async function updateWhatsappTemplate(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = str(formData, "id");
  const body = str(formData, "body");
  if (!id) fail("whatsapp", "Plantilla no válida.");
  if (!body) fail("whatsapp", "El mensaje no puede estar vacío.");

  const { error } = await supabase
    .from("whatsapp_templates")
    .update({ body })
    .eq("id", id)
    .eq("professional_id", user.id);

  if (error) {
    console.error("[settings/updateWhatsappTemplate]", error);
    fail("whatsapp", "No se pudo guardar. Puede que falten migraciones (0031).");
  }
  ok("whatsapp");
}
