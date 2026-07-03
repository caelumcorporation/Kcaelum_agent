"use server";

import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import sharp from "sharp";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";

const VALID_TAGS = new Set([
  "antes",
  "despues",
  "progreso",
  "plato_comida",
  "documento",
  "otro",
]);

const MAX_OUTPUT_BYTES = 8 * 1024 * 1024; // 8 MB tras procesar.

function galleryRedirect(patientId: string, message: string): never {
  redirect(
    `/dashboard/patients/${patientId}?tab=galeria&error=` +
      encodeURIComponent(message),
  );
}

// Detecta el mime real por magic bytes. Rechaza cualquier cosa que no sea
// una imagen jpeg/png/webp para evitar procesar binarios arbitrarios.
function isSupportedImage(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // JPEG: FF D8
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return true;
  // PNG: 89 50 4E 47
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return true;
  }
  // WEBP: "RIFF"...."WEBP" (bytes 8-11)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function uploadPatientImage(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    galleryRedirect(patientId, "Sesión expirada. Vuelve a iniciar sesión.");
  }
  if (!(await assertPatientOwnership(patientId, user.id))) {
    galleryRedirect(patientId, "Paciente no encontrado.");
  }

  const rawTag = formData.get("tag");
  const tag =
    typeof rawTag === "string" && VALID_TAGS.has(rawTag) ? rawTag : "otro";

  const rawCaption = formData.get("caption");
  const caption =
    typeof rawCaption === "string" && rawCaption.trim()
      ? rawCaption.trim()
      : null;

  const rawTakenAt = formData.get("taken_at");
  const takenAt =
    typeof rawTakenAt === "string" && rawTakenAt.trim()
      ? rawTakenAt.trim()
      : null;

  const files = formData
    .getAll("file")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length === 0) {
    galleryRedirect(patientId, "No se seleccionó ninguna imagen.");
  }

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isSupportedImage(bytes)) {
      galleryRedirect(
        patientId,
        "Solo se permiten imágenes JPEG, PNG o WEBP.",
      );
    }

    let data: Buffer;
    let width: number | null = null;
    let height: number | null = null;
    try {
      const result = await sharp(Buffer.from(bytes))
        .rotate()
        .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      data = result.data;
      width = result.info.width ?? null;
      height = result.info.height ?? null;
    } catch {
      galleryRedirect(patientId, "No se pudo procesar una de las imágenes.");
    }

    if (data.byteLength > MAX_OUTPUT_BYTES) {
      galleryRedirect(
        patientId,
        "Una imagen supera el límite de 8 MB tras procesarla.",
      );
    }

    const path = `${user.id}/${patientId}/${randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from("patient-images")
      .upload(path, data, { contentType: "image/jpeg", upsert: true });
    if (uploadError) {
      galleryRedirect(patientId, uploadError.message);
    }

    const { error: insertError } = await supabase
      .from("patient_images")
      .insert({
        patient_id: patientId,
        professional_id: user.id,
        storage_path: path,
        tag,
        caption,
        taken_at: takenAt,
        size_bytes: data.byteLength,
        mime: "image/jpeg",
        width,
        height,
      });
    if (insertError) {
      // Limpiamos el objeto huérfano si la fila no se pudo insertar.
      await supabase.storage.from("patient-images").remove([path]);
      galleryRedirect(patientId, insertError.message);
    }
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?tab=galeria`);
}

// Sube/actualiza la foto de perfil del paciente (Lote 2). Reusa el bucket
// patient-images con tag 'avatar'; la foto vigente es la fila más reciente con
// ese tag (se consulta así en page.tsx). No requiere columna ni migración nueva.
export async function uploadPatientAvatar(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("Sesión expirada. Vuelve a iniciar sesión."),
    );
  }
  if (!(await assertPatientOwnership(patientId, user.id))) {
    redirect("/dashboard/patients?error=not_found");
  }

  const file = formData
    .getAll("file")
    .find((f): f is File => f instanceof File && f.size > 0);
  if (!file) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("No se seleccionó ninguna imagen."),
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isSupportedImage(bytes)) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("Solo se permiten imágenes JPEG, PNG o WEBP."),
    );
  }

  let data: Buffer;
  try {
    // Recorte cuadrado centrado para el avatar.
    const result = await sharp(Buffer.from(bytes))
      .rotate()
      .resize(512, 512, { fit: "cover" })
      .jpeg({ quality: 85 })
      .toBuffer();
    data = result;
  } catch {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent("No se pudo procesar la imagen."),
    );
  }

  const path = `${user.id}/${patientId}/avatar-${randomUUID()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from("patient-images")
    .upload(path, data, { contentType: "image/jpeg", upsert: true });
  if (uploadError) {
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent(uploadError.message),
    );
  }

  const { error: insertError } = await supabase.from("patient_images").insert({
    patient_id: patientId,
    professional_id: user.id,
    storage_path: path,
    tag: "avatar",
    caption: null,
    taken_at: null,
    size_bytes: data.byteLength,
    mime: "image/jpeg",
  });
  if (insertError) {
    await supabase.storage.from("patient-images").remove([path]);
    redirect(
      `/dashboard/patients/${patientId}?error=` +
        encodeURIComponent(insertError.message),
    );
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}`);
}

export async function deletePatientImage(patientId: string, imageId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    galleryRedirect(patientId, "Sesión expirada. Vuelve a iniciar sesión.");
  }
  if (!(await assertPatientOwnership(patientId, user.id))) {
    galleryRedirect(patientId, "Paciente no encontrado.");
  }

  // RLS garantiza que solo veamos filas del profesional dueño.
  const { data: row, error: readError } = await supabase
    .from("patient_images")
    .select("storage_path")
    .eq("id", imageId)
    .eq("patient_id", patientId)
    .maybeSingle();
  if (readError) {
    galleryRedirect(patientId, readError.message);
  }
  if (!row) {
    galleryRedirect(patientId, "La imagen ya no existe.");
  }

  const storagePath =
    typeof row.storage_path === "string" ? row.storage_path : null;
  if (storagePath) {
    await supabase.storage.from("patient-images").remove([storagePath]);
  }

  const { error: deleteError } = await supabase
    .from("patient_images")
    .delete()
    .eq("id", imageId)
    .eq("patient_id", patientId);
  if (deleteError) {
    galleryRedirect(patientId, deleteError.message);
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  redirect(`/dashboard/patients/${patientId}?tab=galeria`);
}
