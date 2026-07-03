"use server";

import sharp, { type OutputInfo } from "sharp";

import { createServiceClient } from "@/lib/supabase/service";
import {
  reporteSemanalSchema,
  type ReporteSemanalInput,
} from "@/lib/validation/reporte-semanal";

// Server Action del submit del reporte semanal del paciente. El portal del
// paciente no tiene login: la credencial es portal_token. Validamos el token y
// escribimos con SERVICE CLIENT (bypassa RLS), igual que el resto del portal.

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB tras re-codificar
const TIPOS_FOTO = ["frente", "perfil", "espalda"] as const;
type TipoFoto = (typeof TIPOS_FOTO)[number];

export type SubmitReporteResult =
  | { ok: true; reporteId: string }
  | { ok: false; message: string };

// Detecta el MIME real por magic bytes (no confiar en el header del cliente).
function detectMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg";
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return "image/png";
  if (
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  )
    return "image/webp";
  return null;
}

// FormData entrega todo como string. Convierte "" → null y números válidos.
function num(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
function str(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  return t === "" ? null : t;
}

// semana_plan = semanas transcurridas desde el inicio del programa + 1.
function semanaDesde(startIso: string | null): number {
  if (!startIso) return 1;
  const start = new Date(startIso).getTime();
  if (!Number.isFinite(start)) return 1;
  const diffMs = Date.now() - start;
  if (diffMs < 0) return 1;
  return Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000)) + 1;
}

export async function submitReporteSemanal(
  portalToken: string,
  formData: FormData,
): Promise<SubmitReporteResult> {
  const supa = createServiceClient();

  // 1) Validar token → paciente.
  if (!/^[0-9a-fA-F-]{36}$/.test(portalToken)) {
    return { ok: false, message: "Enlace inválido." };
  }
  const { data: patient } = await supa
    .from("patients")
    .select("id, professional_id, gender, created_at")
    .eq("portal_token", portalToken)
    .maybeSingle();
  if (!patient) {
    return { ok: false, message: "Enlace inválido o expirado." };
  }

  // 2) Mapear y validar los campos de texto/numéricos con zod.
  const raw = {
    tipo: str(formData, "tipo"),
    periodo: str(formData, "periodo"),
    periodo_comentario: str(formData, "periodo_comentario") ?? undefined,
    peso_min: num(formData, "peso_min"),
    peso_max: num(formData, "peso_max"),
    frecuencia_pesaje: str(formData, "frecuencia_pesaje"),
    peso_comentario: str(formData, "peso_comentario") ?? undefined,
    cintura: num(formData, "cintura"),
    cadera: num(formData, "cadera"),
    brazo_relajado: num(formData, "brazo_relajado"),
    brazo_contraido: num(formData, "brazo_contraido"),
    muslo: num(formData, "muslo"),
    hambre: str(formData, "hambre"),
    hambre_detalle: str(formData, "hambre_detalle") ?? undefined,
    relacion_comida: str(formData, "relacion_comida"),
    relacion_comida_comentario:
      str(formData, "relacion_comida_comentario") ?? undefined,
    energia: str(formData, "energia"),
    energia_comentario: str(formData, "energia_comentario") ?? undefined,
    motivacion: str(formData, "motivacion"),
    motivacion_comentario: str(formData, "motivacion_comentario") ?? undefined,
    precision_dieta: str(formData, "precision_dieta"),
    precision_comentario: str(formData, "precision_comentario") ?? undefined,
    horarios: str(formData, "horarios"),
    horarios_comentario: str(formData, "horarios_comentario") ?? undefined,
    digestivo: str(formData, "digestivo"),
    digestivo_comentario: str(formData, "digestivo_comentario") ?? undefined,
    adaptacion: str(formData, "adaptacion"),
    adaptacion_comentario:
      str(formData, "adaptacion_comentario") ?? undefined,
    agua: num(formData, "agua"),
    alimentos: str(formData, "alimentos") ?? undefined,
    extra: str(formData, "extra") ?? undefined,
    horas_sueno: num(formData, "horas_sueno"),
    calidad_sueno: str(formData, "calidad_sueno"),
    calidad_sueno_comentario:
      str(formData, "calidad_sueno_comentario") ?? undefined,
    estres: str(formData, "estres"),
    estres_comentario: str(formData, "estres_comentario") ?? undefined,
  };

  let parsed: ReporteSemanalInput;
  try {
    parsed = reporteSemanalSchema.parse(raw);
  } catch {
    return {
      ok: false,
      message: "Hay datos inválidos en el formulario. Revisa los campos.",
    };
  }

  // 2b) Período obligatorio para pacientes femeninas.
  if (patient.gender === "female" && parsed.periodo == null) {
    return { ok: false, message: "Indica tu estado de período." };
  }

  // 3) Fotos: en modalidad completo exigimos los 3 ángulos; en solo_medidas
  //    también (el reporte siempre lleva fotos de control según el SPEC).
  const fotos = new Map<TipoFoto, Buffer>();
  for (const tipo of TIPOS_FOTO) {
    const file = formData.get(`foto_${tipo}`);
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: `Falta la foto de ${tipo}.` };
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = detectMime(buf);
    if (!mime) {
      return {
        ok: false,
        message: `La foto de ${tipo} no es una imagen válida (JPEG, PNG o WebP).`,
      };
    }
    fotos.set(tipo, buf);
  }

  // 4) Calcular semana_plan. patients no tiene fecha_inicio: usamos el
  //    start_date del plan más antiguo, con fallback al alta del paciente.
  const { data: primerPlan } = await supa
    .from("meal_plans")
    .select("start_date")
    .eq("patient_id", patient.id)
    .order("start_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  const semanaPlan = semanaDesde(
    primerPlan?.start_date ?? patient.created_at ?? null,
  );

  // 5) Insert del reporte.
  const { data: reporte, error: e1 } = await supa
    .from("reportes_semanales")
    .insert({
      patient_id: patient.id,
      professional_id: patient.professional_id,
      tipo: parsed.tipo,
      semana_plan: semanaPlan,
      peso_min: parsed.peso_min,
      peso_max: parsed.peso_max,
      frecuencia_pesaje: parsed.frecuencia_pesaje,
      peso_comentario: parsed.peso_comentario ?? null,
      cintura: parsed.cintura,
      cadera: parsed.cadera,
      brazo_relajado: parsed.brazo_relajado,
      brazo_contraido: parsed.brazo_contraido,
      muslo: parsed.muslo,
      periodo: parsed.periodo,
      periodo_comentario: parsed.periodo_comentario ?? null,
      hambre: parsed.hambre,
      hambre_detalle: parsed.hambre_detalle ?? null,
      relacion_comida: parsed.relacion_comida,
      relacion_comida_comentario: parsed.relacion_comida_comentario ?? null,
      energia: parsed.energia,
      energia_comentario: parsed.energia_comentario ?? null,
      motivacion: parsed.motivacion,
      motivacion_comentario: parsed.motivacion_comentario ?? null,
      precision_dieta: parsed.precision_dieta,
      precision_comentario: parsed.precision_comentario ?? null,
      horarios: parsed.horarios,
      horarios_comentario: parsed.horarios_comentario ?? null,
      digestivo: parsed.digestivo,
      digestivo_comentario: parsed.digestivo_comentario ?? null,
      adaptacion: parsed.adaptacion,
      adaptacion_comentario: parsed.adaptacion_comentario ?? null,
      agua: parsed.agua,
      alimentos: parsed.alimentos ?? null,
      extra: parsed.extra ?? null,
      horas_sueno: parsed.horas_sueno,
      calidad_sueno: parsed.calidad_sueno,
      calidad_sueno_comentario: parsed.calidad_sueno_comentario ?? null,
      estres: parsed.estres,
      estres_comentario: parsed.estres_comentario ?? null,
    })
    .select("id")
    .single();
  if (e1 || !reporte) {
    return { ok: false, message: "No se pudo guardar el reporte." };
  }

  // 6) Procesar y subir fotos. Re-codificamos con sharp (quita EXIF, corrige
  //    orientación, redimensiona y comprime). Si algo falla, borramos el
  //    reporte (cascade limpia reportes_fotos) y los objetos ya subidos.
  const subidas: string[] = [];
  const rollback = async () => {
    if (subidas.length > 0) {
      await supa.storage.from("reportes-fotos").remove(subidas);
    }
    await supa.from("reportes_semanales").delete().eq("id", reporte.id);
  };

  for (const tipo of TIPOS_FOTO) {
    const original = fotos.get(tipo)!;
    let out: Buffer;
    let meta: OutputInfo;
    try {
      const result = await sharp(original)
        .rotate()
        .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      out = result.data;
      meta = result.info;
    } catch {
      await rollback();
      return { ok: false, message: `No se pudo procesar la foto de ${tipo}.` };
    }

    if (out.byteLength > MAX_PHOTO_BYTES) {
      await rollback();
      return { ok: false, message: `La foto de ${tipo} es demasiado grande.` };
    }

    const path = `${patient.professional_id}/${patient.id}/${reporte.id}/${tipo}.jpg`;
    const { error: upErr } = await supa.storage
      .from("reportes-fotos")
      .upload(path, out, { contentType: "image/jpeg", upsert: true });
    if (upErr) {
      await rollback();
      return { ok: false, message: `No se pudo subir la foto de ${tipo}.` };
    }
    subidas.push(path);

    const { error: fErr } = await supa.from("reportes_fotos").insert({
      reporte_id: reporte.id,
      patient_id: patient.id,
      professional_id: patient.professional_id,
      tipo,
      storage_path: path,
      size_bytes: out.byteLength,
      mime: "image/jpeg",
      width: meta.width,
      height: meta.height,
    });
    if (fErr) {
      await rollback();
      return { ok: false, message: `No se pudo registrar la foto de ${tipo}.` };
    }
  }

  return { ok: true, reporteId: reporte.id };
}
