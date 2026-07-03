"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

function str(formData: FormData, key: string): string | null {
  const v = formData.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}
function num(formData: FormData, key: string): number | null {
  const v = formData.get(key);
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function payloadFrom(
  formData: FormData,
  userId: string,
):
  | { error: string; payload: null }
  | {
      error: null;
      payload: {
        professional_id: string;
        name: string;
        description: string | null;
        price_pen: number | null;
        currency: string;
        duration_days: number | null;
        num_consultations: number | null;
        num_plans: number | null;
        active: boolean;
      };
    } {
  const name = str(formData, "name");
  if (!name) return { error: "El nombre es obligatorio.", payload: null };

  return {
    error: null,
    payload: {
      professional_id: userId,
      name,
      description: str(formData, "description"),
      price_pen: num(formData, "price_pen"),
      currency: "PEN",
      duration_days: num(formData, "duration_days"),
      num_consultations: num(formData, "num_consultations"),
      num_plans: num(formData, "num_plans"),
      active: formData.get("active") === "on",
    },
  };
}

export async function createPackage(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) {
    redirect("/dashboard/packages/new?error=" + encodeURIComponent(result.error));
  }

  const { error } = await supabase.from("packages").insert(result.payload);
  if (error) {
    redirect(
      "/dashboard/packages/new?error=" +
        encodeURIComponent(friendlyDbError(error, "el pack")),
    );
  }

  revalidatePath("/dashboard/packages");
  redirect("/dashboard/packages");
}

export async function updatePackage(packageId: string, formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) {
    redirect(
      `/dashboard/packages/${packageId}/edit?error=` +
        encodeURIComponent(result.error),
    );
  }

  const { error } = await supabase
    .from("packages")
    .update(result.payload)
    .eq("id", packageId);

  if (error) {
    redirect(
      `/dashboard/packages/${packageId}/edit?error=` +
        encodeURIComponent(friendlyDbError(error, "el pack")),
    );
  }

  revalidatePath("/dashboard/packages");
  redirect("/dashboard/packages");
}

// ── Variantes "inline" para el modal de packs ──────────────────────────────
// Reusan la misma lógica de payload pero, en lugar de redirect(), devuelven un
// resultado para que el modal cliente cierre + muestre toast + refresque la
// lista. Las variantes con redirect (createPackage/updatePackage) siguen vivas
// para las páginas /new y /edit.

export async function createPackageInline(
  formData: FormData,
): Promise<{ error?: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesión expirada. Vuelve a iniciar sesión." };

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) return { error: result.error };

  const { error } = await supabase.from("packages").insert(result.payload);
  if (error) return { error: friendlyDbError(error, "el pack") };

  revalidatePath("/dashboard/packages");
  return {};
}

export async function updatePackageInline(
  packageId: string,
  formData: FormData,
): Promise<{ error?: string }> {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesión expirada. Vuelve a iniciar sesión." };

  const result = payloadFrom(formData, user.id);
  if (result.error !== null) return { error: result.error };

  const { error } = await supabase
    .from("packages")
    .update(result.payload)
    .eq("id", packageId);
  if (error) return { error: friendlyDbError(error, "el pack") };

  revalidatePath("/dashboard/packages");
  return {};
}

export async function deletePackage(packageId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase.from("packages").delete().eq("id", packageId);

  revalidatePath("/dashboard/packages");
  redirect("/dashboard/packages");
}
