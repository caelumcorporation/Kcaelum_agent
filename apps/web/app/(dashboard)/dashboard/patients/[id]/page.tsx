import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Archive,
  CalendarPlus,
  CheckCircle2,
  Download,
   MoreHorizontal,
  Pencil,
  RotateCcw,
  Sparkles,
} from "lucide-react";

import dynamic from "next/dynamic";

// Lazy: modales que solo se montan al abrirse (fuera del first paint).
const OnboardingResponsesModal = dynamic(() =>
  import("@/components/dashboard/patients/onboarding-responses-modal").then(
    (m) => m.OnboardingResponsesModal,
  ),
);
import { PatientTabs, type PatientTab } from "@/components/dashboard/patients/patient-tabs";
import { PatientSnapshot } from "@/components/dashboard/patients/patient-snapshot";
import { ObjetivoCardEditable } from "@/components/dashboard/patients/objetivo-card-editable";
import { DatosPersonalesEditable } from "@/components/dashboard/patients/datos-personales-editable";
import { SaludEditable } from "@/components/dashboard/patients/salud-editable";
import { EstiloVidaPanel } from "@/components/dashboard/patients/estilo-vida-panel";
import { AntecedentesEditable } from "@/components/dashboard/patients/antecedentes-editable";
import { FichaClinicaSummary } from "@/components/dashboard/patients/ficha-clinica-summary";
import { updatePatientField } from "./inline-edit-actions";
import {
  updatePatientNote,
  updateConsultationNote,
  addPatientNoteInline,
} from "./notes-actions";
import { RecentNotesCard } from "@/components/dashboard/patients/recent-notes-card";
import { ImcBar } from "@/components/dashboard/patients/imc-bar";
import { bmiTone, TONE_COLOR } from "@/lib/health/semantic";
import { AntropometriaSnapshot } from "@/components/dashboard/patients/antropometria-snapshot";
import { BmiChart } from "@/components/dashboard/antropometria/bmi-chart";
import { WeightEvolutionChart } from "@/components/dashboard/antropometria/weight-evolution-chart";
import { AntropometriaTablaUnificada } from "@/components/dashboard/antropometria/antropometria-tabla-unificada";
import { Somatocarta } from "@/components/dashboard/antropometria/somatocarta";
import { SkinfoldSparklines } from "@/components/dashboard/antropometria/skinfold-sparklines";
import { FormulaSelector } from "@/components/dashboard/antropometria/formula-selector";
import {
  buildBodyFatCards,
  buildLeanMassCards,
} from "@/lib/anthropometry/formula-catalog";
import { asPatientBodyFatFormula } from "@/lib/anthropometry/body-fat";
import {
  ALL_NUMERIC_FIELDS,
  countFilledFields,
  type MeasurementNumericKey,
} from "@/components/dashboard/measurements/shared";
import {
  MeasurementsEditor,
  type EditorRow,
  type DerivedView,
} from "@/components/dashboard/antropometria/measurements-editor";
import {
  updateMeasurementField,
  deleteMeasurementInline,
} from "./measurements/inline-edit-actions";
import {
  bmiClass,
  BMI_CLASS_LABEL,
  sexFromGender,
} from "@/lib/anthropometry/calculations";
import { buildAnthroHistory } from "@/lib/anthropometry/history";
import {
  SOMATOTYPE_CATEGORY_LABEL,
} from "@/lib/anthropometry/somatotype";
import {
  computeLeanMass,
  LEAN_MASS_FORMULAS,
  type LeanMassFormula,
} from "@/lib/anthropometry/muscle-mass";
import {
  changePatientBodyFatFormula,
  changePatientLeanMassFormula,
} from "./measurements/formula-actions";
import { PatientProfileCard } from "@/components/dashboard/patients/patient-profile-card";
import { ChatPanel, type ChatMsg } from "@/components/dashboard/patients/chat-panel";
import {
  ReportesPanel,
  type ReporteRow,
} from "@/components/dashboard/patients/reportes-panel";
import { type FfqRow } from "@/components/dashboard/patients/ffq-view";
import { HabitosAlimenticiosPanel } from "@/components/dashboard/patients/habitos-alimenticios-panel";
import { PlanPreviewButton } from "@/components/dashboard/plans/plan-preview-button";
import {
  PatientTagsEditor,
} from "@/components/dashboard/patients/patient-tags-editor";
import type { TagDef } from "@/components/dashboard/patients/manage-tags-modal";
import { assignTag, unassignTag } from "../tags-actions";
import {
  QuickSendButton,
  type WhatsAppTemplate,
} from "@/components/whatsapp/quick-send-button";
import { logWhatsAppSend } from "@/lib/whatsapp/actions";
const StartConsultationModal = dynamic(() =>
  import("@/components/dashboard/consultations/start-consultation-modal").then(
    (m) => m.StartConsultationModal,
  ),
);
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { suggestCalorieAdjustment } from "@/lib/adherence/adaptive";
import { calculateAdherence } from "@/lib/adherence/summary";
import { createClient } from "@/lib/supabase/server";
import { cn, formatGoal } from "@/lib/utils";

import {
  archivePatient,
  deletePatient,
  reactivatePatient,
  restorePlanAsActive,
} from "./actions";
import {
  NotesTimeline,
  type NoteItem,
  type TimelineEvent,
} from "@/components/dashboard/patients/notes-timeline";
import { DeletePatientDialog } from "@/components/dashboard/patients/delete-patient-dialog";
import { GalleryView } from "@/components/dashboard/patients/gallery-view";
import { CustomFieldsForm } from "@/components/dashboard/patients/custom-fields-form";
import {
  uploadPatientImage,
  deletePatientImage,
  uploadPatientAvatar,
} from "./gallery-actions";
import { savePatientCustomFields } from "./custom-fields-actions";
import { AthleteProfileCard } from "@/components/dashboard/athlete/athlete-profile-card";
import type { AthleteProfileValues } from "@/components/dashboard/athlete/athlete-profile-form";
import { saveAthleteProfile, setPatientIsAthlete } from "./athlete-actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  sent?: string;
  ok?: string;
  tab?: string;
}>;

export default async function PatientDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error: errorParam, sent, ok, tab } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient, error } = await supabase
    .from("patients")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !patient) {
    notFound();
  }

  const { data: lastMeasurement } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg, body_fat_percent, waist_cm, hip_cm, arm_cm")
    .eq("patient_id", id)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: plans } = await supabase
    .from("meal_plans")
    .select(
      "id, title, total_calories, target_protein_g, target_carbs_g, target_fat_g, start_date, active, generated_by_ai",
    )
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .limit(50);

  const { count: plansCount } = await supabase
    .from("meal_plans")
    .select("id", { count: "exact", head: true })
    .eq("patient_id", id);

  const { count: measurementsCount } = await supabase
    .from("measurements")
    .select("id", { count: "exact", head: true })
    .eq("patient_id", id);

  // Onboarding completado: badge + respuestas crudas (migración 0030/0035).
  const { data: completedOnboarding } = await supabase
    .from("onboarding_responses")
    .select("completed_at, responses, template_id")
    .eq("patient_id", id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Adherencia: meal_logs últimos 30 días + mediciones del paciente
  // reportadas desde el Daily Coach (source='daily_coach').
  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { data: recentLogs } = await supabase
    .from("meal_logs")
    .select("logged_at, meal_type, followed_plan, description, source")
    .eq("patient_id", id)
    .gte("logged_at", thirtyDaysAgo)
    .order("logged_at", { ascending: false });

  const { data: dcWeights } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg, source")
    .eq("patient_id", id)
    .eq("source", "daily_coach")
    .order("measured_at", { ascending: false })
    .limit(10);

  // Plan activo + macros para la card "Plan vigente".
  const { data: activePlanFull } = await supabase
    .from("meal_plans")
    .select(
      "id, title, total_calories, target_protein_g, target_carbs_g, target_fat_g",
    )
    .eq("patient_id", id)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let mealsPerDay = 5;
  if (activePlanFull) {
    const { count } = await supabase
      .from("meals")
      .select("id", { count: "exact", head: true })
      .eq("meal_plan_id", activePlanFull.id);
    if (count != null && count > 0) mealsPerDay = count;
  }

  // Próxima cita.
  const { data: nextAppointment } = await supabase
    .from("appointments")
    .select("scheduled_at, status")
    .eq("patient_id", id)
    .in("status", ["scheduled", "confirmed"])
    .gte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  // ── Contexto para el composer de WhatsApp (etapa 10) ──────────────────
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const { data: professional } = await supabase
    .from("professionals")
    .select("full_name, brand_name, public_slug")
    .eq("id", patient.professional_id)
    .maybeSingle();
  const nutriName =
    professional?.brand_name?.trim() ||
    professional?.full_name ||
    "tu nutricionista";

  const { data: waTemplatesRaw } = await supabase
    .from("whatsapp_templates")
    .select("id, kind, name, body")
    .eq("professional_id", patient.professional_id)
    .order("created_at", { ascending: true });
  const waTemplates: WhatsAppTemplate[] = waTemplatesRaw ?? [];

  let planLink = "";
  if (activePlanFull) {
    const { data: shareToken } = await supabase
      .from("plan_share_tokens")
      .select("token")
      .eq("meal_plan_id", activePlanFull.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (shareToken?.token) planLink = `${appUrl}/plan/${shareToken.token}`;
  }

  let onboardingLink = "";
  if (professional?.public_slug) {
    const { data: pendingOnb } = await supabase
      .from("onboarding_responses")
      .select("access_token")
      .eq("patient_id", id)
      .neq("status", "completed")
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (pendingOnb?.access_token) {
      onboardingLink = `${appUrl}/p/${professional.public_slug}/onboarding/${pendingOnb.access_token}`;
    }
  }

  // Tags del paciente (etapa 13).
  const { data: tagCatalogRows } = await supabase
    .from("patient_tag_catalog")
    .select("id, name, color")
    .order("name", { ascending: true });
  const allTags: TagDef[] = tagCatalogRows ?? [];
  const { data: tagAssignRows } = await supabase
    .from("patient_tag_assignments")
    .select("tag_id")
    .eq("patient_id", id);
  const assignedTagIds = (tagAssignRows ?? []).map((a) => a.tag_id);

  // ── Timeline cronológico (etapa 15) ───────────────────────────────────
  const [
    { data: notesRows },
    { data: consultationRows },
    { data: paymentRows },
    { data: waLogRows },
    { data: measurementRows },
    { data: planRows },
  ] = await Promise.all([
    supabase
      .from("patient_notes")
      .select("id, body, author_name, created_at")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("consultations")
      .select(
        "id, type, status, created_at, started_at, completed_at, internal_notes, anamnesis_text, first_visit_motivo, is_first_visit",
      )
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("payments")
      .select("id, amount, currency, method, status, paid_at, created_at")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("whatsapp_outbound_log")
      .select("id, template_kind, message_body, sent_at")
      .eq("patient_id", id)
      .order("sent_at", { ascending: false })
      .limit(50),
    supabase
      .from("measurements")
      .select("id, measured_at, weight_kg, source")
      .eq("patient_id", id)
      .order("measured_at", { ascending: false })
      .limit(50),
    supabase
      .from("meal_plans")
      .select("id, title, created_at, generated_by_ai")
      .eq("patient_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const notesList: NoteItem[] = (notesRows ?? []) as NoteItem[];

  // Tareas por consulta (migración 0073). Query tolerante: si las columnas no
  // existen aún, el mapa queda vacío y no se muestran tareas en el timeline.
  const consultTasksById = new Map<
    string,
    { patient: string | null; professional: string | null }
  >();
  const consultIds = (consultationRows ?? []).map((c) => c.id as string);
  if (consultIds.length > 0) {
    const { data: ctasks } = await supabase
      .from("consultations")
      .select("id, tasks_patient, tasks_professional")
      .in("id", consultIds);
    for (const t of ctasks ?? []) {
      consultTasksById.set(t.id as string, {
        patient: (t.tasks_patient as string | null) ?? null,
        professional: (t.tasks_professional as string | null) ?? null,
      });
    }
  }

  const timelineEvents: TimelineEvent[] = [];
  for (const n of notesRows ?? []) {
    timelineEvents.push({
      id: `note-${n.id}`,
      type: "nota",
      title: n.author_name ? `Nota de ${n.author_name}` : "Nota interna",
      detail: n.body,
      at: n.created_at,
    });
  }
  for (const c of consultationRows ?? []) {
    // Compone el detalle del evento con la data clínica de la consulta:
    // motivo (primera) → notas internas → anamnesis (si difiere) → tareas.
    const parts: string[] = [];
    const motivo = (c.first_visit_motivo as string | null)?.trim();
    const internal = (c.internal_notes as string | null)?.trim();
    const anamnesis = (c.anamnesis_text as string | null)?.trim();
    const tasks = consultTasksById.get(c.id as string);
    if (c.is_first_visit && motivo) parts.push(`Motivo: ${motivo}`);
    if (internal) parts.push(internal);
    // anamnesis_text suele duplicar el motivo en primera consulta.
    if (anamnesis && anamnesis !== motivo) parts.push(anamnesis);
    if (tasks?.patient?.trim())
      parts.push(`Tareas para el paciente:\n${tasks.patient.trim()}`);
    if (tasks?.professional?.trim())
      parts.push(
        `Tareas para el nutricionista:\n${tasks.professional.trim()}`,
      );
    timelineEvents.push({
      id: `consult-${c.id}`,
      type: "consulta",
      title: `Consulta ${c.type ?? ""} · ${c.status ?? ""}`.trim(),
      detail: parts.length > 0 ? parts.join("\n\n") : null,
      at: c.completed_at ?? c.started_at ?? c.created_at,
    });
  }
  for (const p of paymentRows ?? []) {
    timelineEvents.push({
      id: `pay-${p.id}`,
      type: "pago",
      title: `Pago ${p.status ?? ""} · ${p.currency ?? "PEN"} ${p.amount}`,
      detail: p.method ?? null,
      at: p.paid_at ?? p.created_at,
    });
  }
  for (const w of waLogRows ?? []) {
    timelineEvents.push({
      id: `wa-${w.id}`,
      type: "whatsapp",
      title: `WhatsApp${w.template_kind ? ` · ${w.template_kind}` : ""}`,
      detail: w.message_body,
      at: w.sent_at,
    });
  }
  for (const m of measurementRows ?? []) {
    timelineEvents.push({
      id: `meas-${m.id}`,
      type: "medicion",
      title: m.weight_kg ? `Medición · ${m.weight_kg} kg` : "Medición",
      detail:
        m.source === "patient_onboarding" ? "Cargada por el paciente" : null,
      at: m.measured_at,
    });
  }
  for (const pl of planRows ?? []) {
    timelineEvents.push({
      id: `plan-${pl.id}`,
      type: "plan",
      title: `Plan: ${pl.title}${pl.generated_by_ai ? " (IA)" : ""}`,
      detail: null,
      at: pl.created_at,
    });
  }

  const waPhone = patient.whatsapp_number ?? patient.phone ?? "";
  const waVars: Record<string, string> = {
    nombre: String(patient.full_name).split(" ")[0] ?? "",
    nutri_name: nutriName,
    plan_link: planLink,
    link: onboardingLink || planLink,
    fecha: nextAppointment
      ? new Date(nextAppointment.scheduled_at).toLocaleString("es-PE", {
          weekday: "long",
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "",
  };

  const adherence = calculateAdherence(
    (recentLogs ?? []).map((l) => ({
      logged_at: l.logged_at,
      meal_type: l.meal_type,
      followed_plan: l.followed_plan,
    })),
    mealsPerDay,
  );

  // Motor adaptativo v1.
  const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const { data: weightHistory } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg")
    .eq("patient_id", id)
    .gte("measured_at", sixtyDaysAgo)
    .not("weight_kg", "is", null)
    .order("measured_at", { ascending: true });

  const adaptive = suggestCalorieAdjustment(
    (weightHistory ?? []).map((m) => ({
      measured_at: m.measured_at,
      weight_kg: Number(m.weight_kg),
    })),
    {
      currentVct: activePlanFull?.total_calories ?? null,
      goal: patient.goal,
    },
  );

  async function archiveAction() {
    "use server";
    await archivePatient(id);
  }
  async function reactivateAction() {
    "use server";
    await reactivatePatient(id);
  }
  async function deleteAction() {
    "use server";
    await deletePatient(id);
  }
  async function restorePlanAction(planId: string) {
    "use server";
    await restorePlanAsActive(id, planId);
  }

  const hasNoData =
    (plansCount ?? 0) === 0 && (measurementsCount ?? 0) === 0;

  // Barras de actividad de los últimos 14 días.
  const activityBars = buildActivityBars(
    (recentLogs ?? []).map((l) => l.logged_at),
    mealsPerDay,
  );

  const imc =
    lastMeasurement?.weight_kg && patient.height_cm
      ? Number(lastMeasurement.weight_kg) /
        Math.pow(Number(patient.height_cm) / 100, 2)
      : null;

  const weightDelta =
    lastMeasurement?.weight_kg && patient.initial_weight_kg
      ? Number(lastMeasurement.weight_kg) - Number(patient.initial_weight_kg)
      : null;

  // Objetivos (bug #15): usa la lista `goals` si está poblada; si no, cae al
  // enum legacy `goal` formateado. Tolerante a la migración 0074 no aplicada.
  const patientGoalsArr = Array.isArray(
    (patient as { goals?: unknown }).goals,
  )
    ? ((patient as { goals?: string[] }).goals ?? []).filter(Boolean)
    : [];
  const goalsDisplay =
    patientGoalsArr.length > 0
      ? patientGoalsArr.join(" · ")
      : formatGoal(patient.goal);

  // ── Campos propios del nutri (Bloque 5, parte render) ─────────────────
  // Definiciones del profesional dueño + valores ya guardados del paciente.
  const { data: customFieldDefs } = await supabase
    .from("professional_custom_fields")
    .select("id, name, field_type, options, is_required, display_order")
    .eq("professional_id", patient.professional_id)
    .eq("applies_to", "patient")
    .order("display_order", { ascending: true });

  const customFields = (customFieldDefs ?? []).map((f) => {
    const rawOptions = (f as { options?: unknown }).options;
    const options = Array.isArray(rawOptions)
      ? rawOptions.filter((o): o is string => typeof o === "string")
      : null;
    return {
      id: f.id as string,
      name: f.name as string,
      fieldType: f.field_type as string,
      options,
      isRequired: Boolean(f.is_required),
    };
  });

  const customFieldValues: Record<
    string,
    { text: string | null; number: number | null; date: string | null; boolean: boolean | null }
  > = {};
  if (customFields.length > 0) {
    const { data: cfvRows } = await supabase
      .from("patient_custom_field_values")
      .select(
        "custom_field_id, value_text, value_number, value_date, value_boolean",
      )
      .eq("patient_id", id);
    for (const row of cfvRows ?? []) {
      const fieldId = row.custom_field_id as string;
      customFieldValues[fieldId] = {
        text: (row.value_text as string | null) ?? null,
        number:
          row.value_number != null ? Number(row.value_number) : null,
        date: (row.value_date as string | null) ?? null,
        boolean: (row.value_boolean as boolean | null) ?? null,
      };
    }
  }

  async function saveCustomFieldsAction(formData: FormData) {
    "use server";
    await savePatientCustomFields(id, formData);
  }

  // ── Modo deportista (B24/B25) ─────────────────────────────────────────
  // is_athlete (mig 0071) y athlete_profiles (mig 0024). Tolerante: si la
  // columna o la tabla no existen aún, degradamos a false / sin perfil.
  const isAthlete = Boolean(
    (patient as Record<string, unknown>).is_athlete,
  );
  const { data: athleteProfileRow } = await supabase
    .from("athlete_profiles")
    .select(
      "sport, level, phase, years_training, competition_date, weight_class_kg, target_weight_kg, medical_supervision_active, coach_certification_self_declared, notes",
    )
    .eq("patient_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const athleteProfile: AthleteProfileValues | null = athleteProfileRow
    ? {
        sport: (athleteProfileRow.sport as string | null) ?? null,
        level: (athleteProfileRow.level as string | null) ?? null,
        phase: (athleteProfileRow.phase as string | null) ?? null,
        years_training:
          athleteProfileRow.years_training != null
            ? Number(athleteProfileRow.years_training)
            : null,
        competition_date:
          (athleteProfileRow.competition_date as string | null) ?? null,
        weight_class_kg:
          athleteProfileRow.weight_class_kg != null
            ? Number(athleteProfileRow.weight_class_kg)
            : null,
        target_weight_kg:
          athleteProfileRow.target_weight_kg != null
            ? Number(athleteProfileRow.target_weight_kg)
            : null,
        medical_supervision_active: Boolean(
          athleteProfileRow.medical_supervision_active,
        ),
        coach_certification_self_declared: Boolean(
          athleteProfileRow.coach_certification_self_declared,
        ),
        notes: (athleteProfileRow.notes as string | null) ?? null,
      }
    : null;

  async function markAthleteAction() {
    "use server";
    await setPatientIsAthlete(id, true);
  }
  async function unmarkAthleteAction() {
    "use server";
    await setPatientIsAthlete(id, false);
  }
  async function saveAthleteProfileAction(formData: FormData) {
    "use server";
    await saveAthleteProfile(id, formData);
  }

  // ── Galería de imágenes del paciente (Bloque 4) ───────────────────────
  const { data: imageRows } = await supabase
    .from("patient_images")
    .select("id, storage_path, tag, caption, taken_at")
    .eq("patient_id", id)
    .order("taken_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  const imagesRaw = imageRows ?? [];
  const signedByPath = new Map<string, string>();
  if (imagesRaw.length > 0) {
    const paths = imagesRaw.map((r) => r.storage_path as string);
    const { data: signed } = await supabase.storage
      .from("patient-images")
      .createSignedUrls(paths, 3600);
    for (const s of signed ?? []) {
      if (s.signedUrl && s.path) signedByPath.set(s.path, s.signedUrl);
    }
  }

  // Foto de perfil: la fila más reciente con tag 'avatar' (imagesRaw viene
  // ordenado desc). Se excluye de la galería para no duplicarla en la grilla.
  const avatarRow = imagesRaw.find((r) => r.tag === "avatar");
  const avatarUrl = avatarRow
    ? (signedByPath.get(avatarRow.storage_path as string) ?? null)
    : null;

  const galleryImages = imagesRaw
    .filter((r) => r.tag !== "avatar")
    .map((r) => {
      const path = r.storage_path as string;
      return {
        id: r.id as string,
        url: signedByPath.get(path) ?? null,
        tag: (r.tag as string | null) ?? null,
        caption: (r.caption as string | null) ?? null,
        takenAt: (r.taken_at as string | null) ?? null,
      };
    });

  async function uploadImageAction(formData: FormData) {
    "use server";
    await uploadPatientImage(id, formData);
  }
  async function deleteImageAction(imageId: string) {
    "use server";
    await deletePatientImage(id, imageId);
  }
  async function uploadAvatarAction(formData: FormData) {
    "use server";
    await uploadPatientAvatar(id, formData);
  }

  // ─────────────────────── Paneles de tabs ───────────────────────

  // Serie real de peso para la curva del panel oscuro (60d, antigua → reciente).
  const weightSeries = (weightHistory ?? [])
    .filter((m) => m.weight_kg != null)
    .map((m) => ({ weight: Number(m.weight_kg), at: m.measured_at }));

  // Solo las métricas con dato real (evita "84.8 kg · — grasa · — cintura").
  const lastMeasurementLine = lastMeasurement
    ? [
        lastMeasurement.weight_kg != null
          ? `${Number(lastMeasurement.weight_kg).toFixed(1)} kg`
          : null,
        lastMeasurement.body_fat_percent != null
          ? `${Number(lastMeasurement.body_fat_percent).toFixed(1)}% grasa`
          : null,
        lastMeasurement.waist_cm != null
          ? `${Number(lastMeasurement.waist_cm).toFixed(0)} cm cintura`
          : null,
      ]
        .filter(Boolean)
        .join(" · ") || null
    : null;

  // B16 · 3 notas más recientes para la card del Resumen. Mezcla las notas
  // sueltas (`patient_notes`, legacy desde v3 que sacó el textarea del tab
  // Notas) con las notas de consultas completadas (`consultations.internal_notes`),
  // que es donde el profesional realmente escribe durante la consulta.
  type RecentNoteSrc = {
    id: string;
    source: "patient" | "consultation";
    rawId: string;
    consultationField?: "internal_notes" | "anamnesis_text";
    body: string;
    author: string | null;
    at: string | null;
  };
  const sourcesForRecent: RecentNoteSrc[] = [
    ...notesList.map((n) => ({
      id: `pn-${n.id}`,
      source: "patient" as const,
      rawId: n.id,
      body: n.body,
      author: n.author_name ?? null,
      at: n.created_at,
    })),
    // B16/M3 · Una nota por consulta. La nota interna explícita (internal_notes)
    // tiene prioridad; en una consulta de CONTROL sin nota interna, la evolución
    // que el profesional escribe vive en anamnesis_text, así que se usa como la
    // nota de esa consulta. En PRIMERA consulta, anamnesis_text duplica el motivo
    // ("¿por qué viene?"), por eso ahí NO se toma como nota.
    ...((consultationRows ?? [])
      .map((c) => {
        const internal = (c.internal_notes as string | null)?.trim();
        const anamnesis = (c.anamnesis_text as string | null)?.trim();
        const motivo = (c.first_visit_motivo as string | null)?.trim();
        let body: string | null = null;
        let field: "internal_notes" | "anamnesis_text" = "internal_notes";
        if (internal) {
          body = internal;
          field = "internal_notes";
        } else if (!c.is_first_visit && anamnesis && anamnesis !== motivo) {
          body = anamnesis;
          field = "anamnesis_text";
        }
        if (!body) return null;
        return {
          id: `cn-${c.id}`,
          source: "consultation" as const,
          rawId: c.id as string,
          consultationField: field,
          body,
          author: null,
          at: c.completed_at ?? c.started_at ?? c.created_at,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x != null)),
  ];
  sourcesForRecent.sort((a, b) => {
    const ta = a.at ? new Date(a.at).getTime() : 0;
    const tb = b.at ? new Date(b.at).getTime() : 0;
    return tb - ta;
  });
  const recentNotes = sourcesForRecent.slice(0, 3).map((n) => ({
    id: n.id,
    source: n.source,
    rawId: n.rawId,
    consultationField: n.consultationField,
    body: n.body,
    author: n.author ?? "Notas de consulta",
    dateLabel: n.at ? formatDate(n.at) : "",
  }));

  const resumenPanel = hasNoData ? (
    <EmptyState
      id={id}
      patient={patient}
      lastMeasurement={lastMeasurement}
    />
  ) : (
    <div className="space-y-4">
      <RecentNotesCard
        patientId={id}
        notes={recentNotes}
        updatePatientNote={updatePatientNote}
        updateConsultationNote={updateConsultationNote}
        addPatientNote={addPatientNoteInline}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.6fr]">
        <ObjetivoCardEditable
          patientId={id}
          goals={patientGoalsArr}
          goalsDisplay={goalsDisplay}
          motivation={
            patient.motivation_score != null
              ? Number(patient.motivation_score)
              : null
          }
          action={updatePatientField}
        />
        <FichaClinicaSummary
          patientId={id}
          medicalConditions={patient.medical_conditions}
          foodPreferences={patient.food_preferences}
          foodDislikes={patient.food_dislikes}
          allergies={patient.allergies}
        />
      </div>
      <PatientSnapshot
      patientId={id}
      activePlan={activePlanFull ?? null}
      mealsPerDay={mealsPerDay}
      adherencePct={adherence.adherence_pct_7d}
      streakDays={adherence.streak_days}
      activityBars={activityBars}
      weightKg={
        lastMeasurement?.weight_kg != null
          ? Number(lastMeasurement.weight_kg)
          : null
      }
      imc={imc}
      waistCm={
        lastMeasurement?.waist_cm != null
          ? Number(lastMeasurement.waist_cm)
          : null
      }
      heightCm={patient.height_cm != null ? Number(patient.height_cm) : null}
      weightDelta={weightDelta}
      lastMeasurementDate={
        lastMeasurement ? formatDate(lastMeasurement.measured_at) : null
      }
      weightSeries={weightSeries}
      lastMeasurementLine={lastMeasurementLine}
      nextAppointmentLine={
        nextAppointment ? formatDateTime(nextAppointment.scheduled_at) : null
      }
      />
      <AntropometriaSnapshot
        patientId={id}
        measuredAt={lastMeasurement ? formatDate(lastMeasurement.measured_at) : null}
        weightKg={
          lastMeasurement?.weight_kg != null
            ? Number(lastMeasurement.weight_kg)
            : null
        }
        heightCm={patient.height_cm != null ? Number(patient.height_cm) : null}
        waistCm={
          lastMeasurement?.waist_cm != null
            ? Number(lastMeasurement.waist_cm)
            : null
        }
        hipCm={
          lastMeasurement?.hip_cm != null ? Number(lastMeasurement.hip_cm) : null
        }
        armCm={
          lastMeasurement?.arm_cm != null ? Number(lastMeasurement.arm_cm) : null
        }
        bodyFatPercent={
          lastMeasurement?.body_fat_percent != null
            ? Number(lastMeasurement.body_fat_percent)
            : null
        }
      />
      {imc != null ? <ImcBar imc={imc} /> : null}
    </div>
  );

  const fichaPanel = (
    <div className="space-y-4">
      {/* Datos personales: franja ancha con inline-edit (Lote 2). */}
      <DatosPersonalesEditable
        patientId={id}
        birthDate={patient.birth_date ?? null}
        gender={patient.gender ?? null}
        phone={patient.phone ?? null}
        email={patient.email ?? null}
        occupation={patient.occupation ?? null}
        referralSource={patient.referral_source ?? null}
        action={updatePatientField}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <SaludEditable
        patientId={id}
        allergies={patient.allergies ?? null}
        medicalConditions={patient.medical_conditions ?? null}
        medications={patient.medications ?? null}
        action={updatePatientField}
      />
      <AthleteProfileCard
        isAthlete={isAthlete}
        profile={athleteProfile}
        markAthleteAction={markAthleteAction}
        unmarkAthleteAction={unmarkAthleteAction}
        saveProfileAction={saveAthleteProfileAction}
      />
      <AntecedentesEditable
        patientId={id}
        familyHistory={patient.family_history ?? null}
        objectiveTimeframe={patient.objective_timeframe ?? null}
        patientGoals={patient.patient_goals ?? null}
        previousTreatments={patient.previous_nutritional_treatments ?? null}
        action={updatePatientField}
      />
      <Section title="Notas">
        {patient.notes ? (
          <p className="text-sm leading-relaxed text-ink">{patient.notes}</p>
        ) : (
          <p className="text-sm text-ink-muted">Sin notas.</p>
        )}
      </Section>
      <Section title="Campos propios">
        {customFields.length > 0 ? (
          <CustomFieldsForm
            patientId={id}
            fields={customFields}
            values={customFieldValues}
            saveAction={saveCustomFieldsAction}
          />
        ) : (
          <p className="text-sm text-ink-muted">
            Aún no defines campos propios. Créalos en Ajustes → Campos propios.
          </p>
        )}
      </Section>
      </div>
    </div>
  );

  // ── Tab "Estilo de vida" (Lote 2) ─────────────────────────────────────
  // sport_activity y food_restrictions vienen de la mig 0081 (tolerante: si no
  // está aplicada, llegan como undefined → null vía el cast).
  const patientRec = patient as Record<string, unknown>;
  const numOrNull = (v: unknown): number | null => {
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const estiloVidaPanel = (
    <EstiloVidaPanel
      patientId={id}
      values={{
        stressLevel: numOrNull(patient.stress_level),
        activityLevel: (patient.activity_level as string | null) ?? null,
        sportActivity: (patientRec.sport_activity as string | null) ?? null,
        sleepHours: numOrNull(patient.sleep_hours),
        sleepQuality: numOrNull(patient.sleep_quality),
        alcoholFrequency: (patient.alcohol_frequency as string | null) ?? null,
        tobaccoFrequency: (patient.tobacco_frequency as string | null) ?? null,
        supplements:
          (patientRec.supplements_authorized as string | null) ?? null,
      }}
      action={updatePatientField}
    />
  );

  const planesPanel = (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="kc-eyebrow">Planes alimenticios</h2>
        <Link
          href={`/dashboard/patients/${id}/plans/new`}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          Nuevo plan
        </Link>
      </div>
      {plans && plans.length > 0 ? (
        <ul className="mt-3 divide-y divide-border">
          {plans.map((p, i) => (
            <li
              key={p.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-baseline sm:justify-between"
            >
              <div className="min-w-0">
                <Link
                  href={`/dashboard/patients/${id}/plans/${p.id}`}
                  className="text-sm font-medium text-ink hover:underline"
                >
                  {p.title}
                </Link>
                {p.generated_by_ai ? (
                  <Badge size="sm" className="ml-2">
                    IA
                  </Badge>
                ) : null}
                <span className="ml-2 font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                  v{plans.length - i}
                </span>
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  {p.total_calories ?? 0} kcal · P{p.target_protein_g ?? 0}/C
                  {p.target_carbs_g ?? 0}/G{p.target_fat_g ?? 0} · desde{" "}
                  {formatDate(p.start_date)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <PlanPreviewButton planId={p.id} />
                <Link
                  href={`/dashboard/patients/${id}/plans/${p.id}/shopping`}
                  className="font-mono text-[11px] text-accent hover:underline"
                >
                  Lista de compras
                </Link>
                {p.active ? (
                  <Badge variant="accent">Vigente</Badge>
                ) : (
                  <form action={restorePlanAction.bind(null, p.id)}>
                    <button
                      type="submit"
                      className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-foreground"
                    >
                      Restaurar
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">
          Aún no hay planes generados para este paciente.
        </p>
      )}
    </div>
  );

  // ── Antropometría avanzada (Lote B) ──────────────────────────────────
  // Historial completo de mediciones (select * tolerante a la migración 0079).
  // buildAnthroHistory normaliza y, si falta el derivado persistido, lo
  // recalcula al vuelo con sexo/edad/talla de la ficha.
  const { data: anthroRows } = await supabase
    .from("measurements")
    .select("*")
    .eq("patient_id", id)
    .order("measured_at", { ascending: false })
    .limit(24);
  const anthroHistory = buildAnthroHistory(
    (anthroRows ?? []) as Array<Record<string, unknown>>,
    {
      sex: sexFromGender(patient.gender),
      ageYears: computeAge(patient.birth_date),
      fichaHeightCm: patient.height_cm != null ? Number(patient.height_cm) : null,
    },
  );
  const latestAnthro = anthroHistory[anthroHistory.length - 1] ?? null;
  // Tendencia del último mes (Δkg sobre la primera medición dentro de 30 días).
  const monthAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const monthPoints = anthroHistory.filter(
    (p) => p.weightKg != null && new Date(p.measuredAt).getTime() >= monthAgoMs,
  );
  const monthTrendKg =
    monthPoints.length >= 2
      ? (monthPoints[monthPoints.length - 1]!.weightKg ?? 0) -
        (monthPoints[0]!.weightKg ?? 0)
      : null;
  const latestBmiClass =
    latestAnthro?.bmi != null ? bmiClass(latestAnthro.bmi) : null;

  // ── Lote C: somatotipo + masa muscular ────────────────────────────────
  const somatoHistory = anthroHistory
    .map((p) => p.somatotype)
    .filter((s): s is NonNullable<typeof s> => s != null);
  const currentSoma = latestAnthro?.somatotype ?? null;

  // Fórmula de masa muscular elegida por paciente (mig 0080; default boer).
  const rawLeanFormula = String(
    (patient as Record<string, unknown>).lean_mass_formula ?? "boer",
  );
  const leanFormula: LeanMassFormula = (
    LEAN_MASS_FORMULAS.some((f) => f.key === rawLeanFormula)
      ? rawLeanFormula
      : "boer"
  ) as LeanMassFormula;
  // Perímetros desde la fila cruda más reciente (no van en AnthroPoint).
  const latestRaw = (anthroRows ?? [])[0] as Record<string, unknown> | undefined;
  const rawNum = (v: unknown): number | null => {
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const muscleResult = computeLeanMass(leanFormula, {
    sex: sexFromGender(patient.gender),
    ageYears: computeAge(patient.birth_date),
    heightCm: latestAnthro?.heightCm ?? null,
    weightKg: latestAnthro?.weightKg ?? null,
    armCm: rawNum(latestRaw?.arm_cm),
    forearmCm: rawNum(latestRaw?.forearm_cm),
    thighCm: rawNum(latestRaw?.thigh_cm),
    calfCm: rawNum(latestRaw?.calf_cm),
    tricepsMm: latestAnthro?.skinfolds.triceps ?? null,
    thighSkinfoldMm: latestAnthro?.skinfolds.thigh ?? null,
    calfSkinfoldMm: rawNum(latestRaw?.calf_skinfold_mm),
  });

  async function changeLeanMassFormulaAction(formulaKey: string) {
    "use server";
    return changePatientLeanMassFormula(id, formulaKey);
  }

  // ── Lote C: selectores visuales de fórmula (% grasa + masa magra) ─────────
  // Medidas presentes en la medición más reciente, para el estado cumple/faltan.
  const availableMeasures: string[] = ALL_NUMERIC_FIELDS.filter(
    (k) => rawNum(latestRaw?.[k as MeasurementNumericKey]) != null,
  );
  const patientSex = sexFromGender(patient.gender);
  // body-fat.ts usa "male"/"female"; mapeo desde Sex ("M"/"F"); default male.
  const bodyFatSex = patientSex === "F" ? "female" : "male";
  const bodyFatFormula = asPatientBodyFatFormula(
    (patient as Record<string, unknown>).body_fat_formula,
  );
  const bodyFatCards = buildBodyFatCards(bodyFatSex);
  const leanCards = buildLeanMassCards();

  async function changeBodyFatFormulaAction(formulaKey: string) {
    "use server";
    return changePatientBodyFatFormula(id, asPatientBodyFatFormula(formulaKey));
  }

  // ── Lote A: tabla de mediciones editable (fila expandible + inline-edit) ──
  const editorRows: EditorRow[] = (anthroRows ?? []).map((raw) => {
    const r = raw as Record<string, unknown>;
    const values: Record<string, number | null> = { height_cm: rawNum(r.height_cm) };
    for (const k of ALL_NUMERIC_FIELDS) values[k] = rawNum(r[k]);
    return {
      id: String(r.id),
      measuredAt: String(r.measured_at),
      notes: (r.notes as string | null) ?? null,
      source: (r.source as string | null) ?? null,
      filledCount: countFilledFields(values),
      values,
    };
  });
  const derivedByRow: Record<string, DerivedView> = {};
  for (const p of anthroHistory) {
    derivedByRow[p.id] = {
      bmi: p.bmi,
      fatMassKg: p.fatMassKg,
      fatFreeMassKg: p.fatFreeMassKg,
      leanBodyMassKg: p.leanBodyMassKg,
      residualMassKg: p.residualMassKg,
      residualMassPct: p.residualMassPct,
      bodyWaterKg: p.bodyWaterKg,
      bodyWaterPct: p.bodyWaterPct,
      ica: p.ica,
      icc: p.icc,
      idealWeightKg: p.idealWeightKg,
      correctedWeightKg: p.correctedWeightKg,
      somatotype: p.somatotype
        ? `${p.somatotype.endo.toFixed(1)}–${p.somatotype.meso.toFixed(1)}–${p.somatotype.ecto.toFixed(1)}`
        : null,
    };
  }

  async function editMeasurementAction(
    measurementId: string,
    field: string,
    value: string | null,
  ) {
    "use server";
    return updateMeasurementField(id, measurementId, field, value);
  }

  async function deleteMeasurementInlineAction(measurementId: string) {
    "use server";
    return deleteMeasurementInline(id, measurementId);
  }

  // Labels de las fórmulas activas, para los chips junto a % grasa / masa magra
  // en la tabla unificada.
  const bodyFatFormulaLabel =
    bodyFatCards.find((c) => c.key === bodyFatFormula)?.label ?? null;
  const leanMassFormulaLabel =
    leanCards.find((c) => c.key === leanFormula)?.label ?? null;

  const medicionesPanel = (
    <div className="space-y-4">
      {/* Resumen rápido */}
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="kc-eyebrow mb-1">Antropometría</h2>
            {latestAnthro ? (
              <p className="text-sm text-ink">
                Última: {formatDate(latestAnthro.measuredAt)} ·{" "}
                {formatKg(latestAnthro.weightKg)}
              </p>
            ) : (
              <p className="text-sm text-ink-muted">Sin mediciones aún.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {latestAnthro ? (
              <a
                href={`/api/patients/${id}/antropometria/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                )}
              >
                Exportar reporte
              </a>
            ) : null}
            <Link
              href={`/dashboard/patients/${id}/measurements`}
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
              )}
            >
              {latestAnthro ? "Ver historial" : "Registrar"}
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
        {latestAnthro ? (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface-soft p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                IMC
              </p>
              <p
                className="mt-1 font-display text-xl font-extrabold text-ink"
                style={
                  latestBmiClass
                    ? { color: TONE_COLOR[bmiTone(latestBmiClass)] }
                    : undefined
                }
              >
                {latestAnthro.bmi != null ? latestAnthro.bmi.toFixed(1) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-soft p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                Clasificación
              </p>
              <p
                className="mt-1 text-sm font-semibold text-ink"
                style={
                  latestBmiClass
                    ? { color: TONE_COLOR[bmiTone(latestBmiClass)] }
                    : undefined
                }
              >
                {latestBmiClass ? BMI_CLASS_LABEL[latestBmiClass] : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-soft p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                Tendencia (30d)
              </p>
              <p
                className={cn(
                  "mt-1 font-mono text-sm font-medium",
                  monthTrendKg == null
                    ? "text-ink"
                    : monthTrendKg < 0
                      ? "text-accent"
                      : monthTrendKg > 0
                        ? "text-destructive"
                        : "text-ink",
                )}
              >
                {monthTrendKg == null
                  ? "—"
                  : `${monthTrendKg > 0 ? "+" : ""}${monthTrendKg.toFixed(1)} kg`}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-soft p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                % grasa
              </p>
              <p className="mt-1 font-display text-xl font-extrabold text-ink">
                {latestAnthro.bodyFatPct != null
                  ? latestAnthro.bodyFatPct.toFixed(1)
                  : "—"}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Gráficos lado a lado */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <BmiChart
          weightKg={latestAnthro?.weightKg ?? null}
          heightCm={latestAnthro?.heightCm ?? null}
        />
        <WeightEvolutionChart
          data={anthroHistory
            .filter((p) => p.weightKg != null)
            .map((p) => ({ at: p.measuredAt, weight: p.weightKg! }))}
        />
      </div>

      {/* Tabla unificada (mockup v4): comparativa transpuesta + inline-edit +
          borrar por columna. Reemplaza la vista plana AntropometriaComparativa
          (el legacy queda en el repo para rollback rápido). */}
      <AntropometriaTablaUnificada
        rows={editorRows}
        derived={derivedByRow}
        sex={sexFromGender(patient.gender)}
        bodyFatFormulaLabel={bodyFatFormulaLabel}
        leanMassFormulaLabel={leanMassFormulaLabel}
        editAction={editMeasurementAction}
        deleteAction={deleteMeasurementInlineAction}
      />

      {/* Lote C: selectores visuales de fórmula (% grasa + masa magra) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <FormulaSelector
          title="% de grasa"
          current={bodyFatFormula}
          cards={bodyFatCards}
          available={availableMeasures}
          fieldName="body_fat_formula"
          onChange={changeBodyFatFormulaAction}
          measurementCount={measurementsCount ?? 0}
          valueLabel={
            latestAnthro?.bodyFatPct != null
              ? `${latestAnthro.bodyFatPct.toFixed(1)}%`
              : null
          }
        />
        <FormulaSelector
          title={muscleResult?.kind === "SM" ? "Masa muscular" : "Masa magra"}
          current={leanFormula}
          cards={leanCards}
          available={availableMeasures}
          fieldName="lean_mass_formula"
          onChange={changeLeanMassFormulaAction}
          valueLabel={
            muscleResult?.value != null
              ? `${muscleResult.value.toFixed(1)} kg`
              : null
          }
        />
      </div>

      {/* Somatotipo */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="text-sm font-semibold text-ink">Somatotipo</h3>
          {currentSoma ? (
            <>
              <p
                className="mt-1 font-display text-2xl font-extrabold text-ink"
                title={SOMATOTYPE_CATEGORY_LABEL[currentSoma.category]}
              >
                {currentSoma.endo.toFixed(1)} – {currentSoma.meso.toFixed(1)} –{" "}
                {currentSoma.ecto.toFixed(1)}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {SOMATOTYPE_CATEGORY_LABEL[currentSoma.category]}
              </p>
              <p className="mt-2 font-mono text-[10px] text-ink-faint">
                Endo (adiposidad) · Meso (músculo-óseo) · Ecto (linealidad)
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              Requiere pliegues, diámetros óseos y perímetros completos en la
              medición.
            </p>
          )}
        </div>
      </div>

      <Somatocarta current={currentSoma} history={somatoHistory} />

      <SkinfoldSparklines points={anthroHistory} />

      {/* Lote A: tabla de mediciones con detalle expandible e inline-edit */}
      <MeasurementsEditor
        rows={editorRows}
        derived={derivedByRow}
        editAction={editMeasurementAction}
      />

      {dcWeights && dcWeights.length >= 2 ? (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="kc-eyebrow mb-2">
            Peso reportado por el paciente (Daily Coach)
          </p>
          <MiniWeightSparkline
            data={dcWeights
              .filter((w) => w.weight_kg != null)
              .reverse()
              .map((w) => ({
                weight: Number(w.weight_kg),
                at: w.measured_at,
              }))}
          />
        </div>
      ) : null}

      <div>
        <Link
          href={`/dashboard/patients/${id}/measurements`}
          className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
        >
          Tomar nueva medición
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  const adherenciaPanel = (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="kc-eyebrow">Adherencia y actividad</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
            Últimos 30 días
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat
            label="Último registro"
            value={
              adherence.last_log_at ? formatDate(adherence.last_log_at) : "—"
            }
          />
          <Stat
            label="Adherencia 7d"
            value={
              adherence.adherence_pct_7d != null
                ? `${adherence.adherence_pct_7d}%`
                : "—"
            }
          />
          <Stat
            label="Racha"
            value={
              adherence.streak_days > 0
                ? `${adherence.streak_days} día${adherence.streak_days === 1 ? "" : "s"}`
                : "—"
            }
          />
          <Stat
            label="Sigue el plan"
            value={
              adherence.followed_plan_rate != null
                ? `${adherence.followed_plan_rate}%`
                : "—"
            }
          />
        </div>

        {recentLogs && recentLogs.length > 0 ? (
          <div className="mt-5">
            <p className="kc-eyebrow mb-2">Últimos registros</p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {recentLogs.slice(0, 6).map((l, i) => (
                <li
                  key={i}
                  className="flex items-baseline justify-between gap-3 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-ink">
                      {formatMealType(l.meal_type)}
                    </span>
                    {l.description ? (
                      <span className="ml-2 text-xs text-ink-muted">
                        {l.description}
                      </span>
                    ) : null}
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {formatDate(l.logged_at)}
                    {l.source === "daily_coach" && " · DC"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-4 text-xs text-ink-muted">
            Aún no hay registros del paciente.
          </p>
        )}
      </div>

      {adaptive ? (
        <div className="rounded-xl border border-accent/30 bg-accent-glow p-5">
          <div className="flex items-start gap-3">
            <div className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white">
              <Sparkles className="size-4" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-ink">
                Sugerencia del motor adaptativo
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                En {adaptive.weeks_observed} semana
                {adaptive.weeks_observed === 1 ? "" : "s"} el paciente cambió{" "}
                {adaptive.delta_kg > 0 ? "+" : ""}
                {adaptive.delta_kg.toFixed(1)} kg (
                {adaptive.velocity_kg_per_week.toFixed(2)} kg/sem vs meta{" "}
                {adaptive.target_velocity_kg_per_week.toFixed(2)} kg/sem).{" "}
                {adaptive.reason}
              </p>
              {adaptive.suggested_adjustment_kcal_per_day !== 0 ? (
                <p className="mt-2 text-sm font-medium text-ink">
                  Ajuste sugerido:{" "}
                  {adaptive.suggested_adjustment_kcal_per_day > 0 ? "+" : ""}
                  {adaptive.suggested_adjustment_kcal_per_day} kcal/día.
                </p>
              ) : null}
              <p className="mt-2 font-mono text-[10px] text-ink-faint">
                Sugerencia, no un cambio automático. Ver docs/adaptive-engine.md.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  const notasPanel = (
    <div className="space-y-4">
      <NotesTimeline events={timelineEvents} />
    </div>
  );

  // Mensajes del chat del portal (tolerante si la migración 0048 no está aún).
  const { data: chatRaw } = await supabase
    .from("portal_messages")
    .select("id, sender, body, created_at")
    .eq("patient_id", id)
    .order("created_at", { ascending: true })
    .limit(100);
  const chatMessages: ChatMsg[] = (chatRaw ?? []).map((m) => ({
    id: m.id as string,
    sender: m.sender as "patient" | "professional",
    body: m.body as string,
    createdAt: m.created_at as string,
  }));
  // Al abrir la ficha, marcamos como leídos los mensajes del paciente (limpia
  // el badge de "sin leer" en la lista de pacientes y el cockpit).
  if (chatMessages.some((m) => m.sender === "patient")) {
    await supabase
      .from("portal_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("patient_id", id)
      .eq("sender", "patient")
      .is("read_at", null);
  }
  const chatPanel = (
    <ChatPanel
      patientId={id}
      patientName={patient.full_name}
      messages={chatMessages}
    />
  );

  // Reportes semanales del paciente (cuestionario del portal) + fotos firmadas.
  const { data: reportesRaw } = await supabase
    .from("reportes_semanales")
    .select("*")
    .eq("patient_id", id)
    .order("fecha_reporte", { ascending: false })
    .limit(60);
  const reportesList = (reportesRaw ?? []) as ReporteRow[];

  const fotosByReporte: Record<string, Record<string, string>> = {};
  if (reportesList.length > 0) {
    const reporteIds = reportesList.map((r) => r.id);
    const { data: fotosRows } = await supabase
      .from("reportes_fotos")
      .select("reporte_id, tipo, storage_path")
      .in("reporte_id", reporteIds);
    const fotos = fotosRows ?? [];
    if (fotos.length > 0) {
      // Firmamos todas las rutas en un solo batch (TTL 1 h). El nutri tiene
      // acceso a su carpeta vía la policy de Storage (foldername[1] = uid).
      const paths = fotos.map((f) => f.storage_path as string);
      const { data: signed } = await supabase.storage
        .from("reportes-fotos")
        .createSignedUrls(paths, 3600);
      const urlByPath = new Map<string, string>();
      for (const s of signed ?? []) {
        if (s.signedUrl && s.path) urlByPath.set(s.path, s.signedUrl);
      }
      for (const f of fotos) {
        const url = urlByPath.get(f.storage_path as string);
        if (!url) continue;
        const rid = f.reporte_id as string;
        (fotosByReporte[rid] ??= {})[f.tipo as string] = url;
      }
    }
  }

  const reportesPanel = (
    <ReportesPanel
      patientId={id}
      gender={patient.gender}
      heightCm={patient.height_cm != null ? Number(patient.height_cm) : null}
      reportes={reportesList}
      fotosByReporte={fotosByReporte}
    />
  );

  // FFQ — frecuencia de consumo reportada por el paciente (migración 0058).
  // Tolerante: si la tabla no existe aún, lista vacía → la vista muestra el
  // estado "sin respuestas".
  const { data: ffqRaw } = await supabase
    .from("ffq_responses")
    .select("frequency, servings_per_unit, ffq_groups(name)")
    .eq("patient_id", id)
    .order("created_at", { ascending: true });
  const ffqRows: FfqRow[] = (ffqRaw ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    // La relación embebida puede llegar como objeto (to-one) o como array
    // según la inferencia de PostgREST; toleramos ambas formas.
    const rawGrp = r.ffq_groups;
    const grp = Array.isArray(rawGrp) ? rawGrp[0] : rawGrp;
    const grpName =
      grp && typeof grp === "object" && typeof (grp as { name?: unknown }).name === "string"
        ? (grp as { name: string }).name
        : "Grupo";
    return {
      groupName: grpName,
      frequency: typeof r.frequency === "string" ? r.frequency : null,
      servingsPerUnit:
        r.servings_per_unit != null ? Number(r.servings_per_unit) : null,
    };
  });
  const habitosPanel = (
    <HabitosAlimenticiosPanel
      patientId={id}
      foodPreferences={patient.food_preferences ?? null}
      foodDislikes={patient.food_dislikes ?? null}
      foodRestrictions={
        (patientRec.food_restrictions as string | null) ?? null
      }
      ffqRows={ffqRows}
      action={updatePatientField}
    />
  );

  // Fotos de control subidas en los reportes semanales (reportes_fotos): se
  // muestran también en la Galería, marcadas como source "reporte" (solo lectura,
  // no se pueden borrar desde acá; viven en su reporte). Lote 2.
  const ANGLE_LABEL: Record<string, string> = {
    frente: "Frente",
    perfil: "Perfil",
    espalda: "Espalda",
  };
  const reportPhotoImages = reportesList.flatMap((r) => {
    const byTipo = fotosByReporte[r.id] ?? {};
    return Object.entries(byTipo).map(([tipo, url]) => ({
      id: `rep-${r.id}-${tipo}`,
      url,
      tag: null,
      caption: `Reporte · ${ANGLE_LABEL[tipo] ?? tipo}`,
      takenAt: (r.fecha_reporte as string | null) ?? null,
      source: "reporte" as const,
    }));
  });
  const galleryImagesAll = [
    ...galleryImages.map((g) => ({ ...g, source: "gallery" as const })),
    ...reportPhotoImages,
  ];

  const galeriaPanel = (
    <GalleryView
      patientId={id}
      images={galleryImagesAll}
      uploadAction={uploadImageAction}
      deleteAction={deleteImageAction}
    />
  );

  // Orden por importancia para retomar contexto del paciente (de más a menos
  // usado): Resumen → Ficha → Estilo de vida → Hábitos alimenticios →
  // Mediciones → Reportes → Adherencia → Planes → Galería → Chat → Notas.
  // (Lote 2: FFQ se absorbió en Hábitos; Indicaciones se quitó — viven en cada plan.)
  const tabs: PatientTab[] = [
    { key: "resumen", label: "Resumen", panel: resumenPanel },
    { key: "ficha", label: "Ficha clínica", panel: fichaPanel },
    { key: "estilo-vida", label: "Estilo de vida", panel: estiloVidaPanel },
    {
      key: "habitos",
      label: "Hábitos alimenticios",
      panel: habitosPanel,
    },
    {
      key: "mediciones",
      label: "Mediciones",
      count: measurementsCount ?? 0,
      panel: medicionesPanel,
    },
    {
      key: "reportes",
      label: "Reportes",
      count: reportesList.length,
      zeroHint:
        "Reportes semanales de progreso (aparecen cuando el paciente responde el onboarding).",
      panel: reportesPanel,
    },
    { key: "adherencia", label: "Adherencia", panel: adherenciaPanel },
    {
      key: "planes",
      label: "Planes",
      count: plansCount ?? 0,
      zeroHint: "Plan alimentario activo (crea uno con Armar plan).",
      panel: planesPanel,
    },
    {
      key: "galeria",
      label: "Galería",
      count: galleryImagesAll.length,
      zeroHint: "Fotos de progreso, mediciones y documentos del paciente.",
      panel: galeriaPanel,
    },
    { key: "chat", label: "Chat", panel: chatPanel },
    { key: "notas", label: "Notas", panel: notasPanel },
  ];

  const patientInitials = getInitials(patient.full_name);

  // ── Datos para el riel lateral (PatientProfileCard) ────────────────────
  // Texto completo y legible: "Masculino · 36 años" en vez del críptico "M · 36a".
  const genderFull = formatGender(patient.gender);
  const ageYears = computeAge(patient.birth_date);
  const genderAge =
    (genderFull && genderFull !== "—") || ageYears != null
      ? [
          genderFull && genderFull !== "—" ? genderFull : null,
          ageYears != null ? `${ageYears} años` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null;

  // Versión del plan vigente: posición dentro del histórico (más antiguo = v1).
  let activePlanVersion: number | null = null;
  if (activePlanFull && plans && plans.length > 0) {
    const idx = plans.findIndex((p) => p.id === activePlanFull.id);
    if (idx >= 0) activePlanVersion = plans.length - idx;
  }

  const nextAppointmentShort = nextAppointment
    ? formatAppointmentShort(nextAppointment.scheduled_at)
    : null;

  const profileCard = (
    <PatientProfileCard
      patientId={id}
      isAthlete={isAthlete}
      avatarUrl={avatarUrl}
      uploadAvatarAction={uploadAvatarAction}
      initials={patientInitials}
      fullName={patient.full_name}
      goalLabel={goalsDisplay === "—" ? "" : goalsDisplay}
      genderAge={genderAge}
      contactPhone={waPhone || null}
      weightKg={
        lastMeasurement?.weight_kg != null
          ? Number(lastMeasurement.weight_kg)
          : null
      }
      imc={imc}
      adherencePct={adherence.adherence_pct_7d}
      motivation={
        patient.motivation_score != null
          ? Number(patient.motivation_score)
          : null
      }
      activePlan={
        activePlanFull
          ? { title: activePlanFull.title, version: activePlanVersion }
          : null
      }
      nextAppointmentLabel={nextAppointmentShort}
    />
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb monoespacio — sticky bajo el header global (h-16). */}
      <nav
        aria-label="Ruta"
        className="kc-enter-item sticky top-16 z-40 -mx-4 flex items-center gap-2 border-b border-border bg-[color:var(--bg)]/95 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-faint backdrop-blur supports-[backdrop-filter]:bg-[color:var(--bg)]/80 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
        style={{ "--kc-i": 0 } as React.CSSProperties}
      >
        <Link
          href="/dashboard/patients"
          className="inline-flex items-center gap-1.5 text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Pacientes
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{patient.full_name}</span>
      </nav>

      {/* Layout de 2 columnas: riel de perfil sticky + contenido.
          gap lg:gap-8 (32px) iguala el bleed -mx-8 de la barra de tabs sticky,
          para que su fondo (z-30 + backdrop-blur) NO se monte sobre el borde
          derecho del card de perfil (antes con gap-6=24px se solapaban 8px). */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8">
        {/* Riel lateral persistente. El offset sticky se alinea con la barra de
            tabs (top-[6.5rem]) para que el card NO asome por encima del
            breadcrumb/tabs al hacer scroll (antes top-5 lo dejaba pegado casi al
            tope y su cabecera sobresalía como un rectángulo blanco · Lote 2/D). */}
        <div className="lg:sticky lg:top-[6.5rem]">{profileCard}</div>

        {/* Columna de contenido */}
        <div className="space-y-6">
      {/* Header / toolbar */}
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
            {!patient.active ? (
              <Badge variant="muted">Archivado</Badge>
            ) : null}
            {isAthlete ? (
              <Badge variant="solid">Deportista</Badge>
            ) : null}
            {completedOnboarding ? (
              <span className="inline-flex items-center gap-2">
                <Badge variant="outline">
                  Onboarding completado{" "}
                  {formatShortDate(completedOnboarding.completed_at)}
                </Badge>
                <OnboardingResponsesModal
                  responses={
                    (completedOnboarding.responses as Record<
                      string,
                      unknown
                    >) ?? {}
                  }
                />
              </span>
            ) : null}
          {allTags.length > 0 ? (
              <PatientTagsEditor
                allTags={allTags}
                assignedIds={assignedTagIds}
                assignTag={assignTag.bind(null, id)}
                unassignTag={unassignTag.bind(null, id)}
              />
          ) : null}
        </div>

        {/* Botonera */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/patients/${id}/edit`}
            className={cn(buttonVariants({ variant: "secondary", size: "icon" }))}
            aria-label="Editar"
            title="Editar"
          >
            <Pencil aria-hidden="true" />
          </Link>
          {waPhone ? (
            <QuickSendButton
              phone={waPhone}
              templates={waTemplates}
              vars={waVars}
              logAction={logWhatsAppSend.bind(null, id)}
            />
          ) : null}
          <Menu
            align="end"
            triggerClassName={cn(
              buttonVariants({ variant: "secondary", size: "icon" }),
            )}
            triggerContent={
              <MoreHorizontal className="size-4" aria-hidden="true" />
            }
          >
            <Link
              href={`/dashboard/patients/${id}/import-from-almendra`}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
            >
              Importar desde Almendra
            </Link>
            <div className="my-1.5 h-px bg-border" />
            <Link
              href={`/dashboard/patients/${id}/plans/from-template`}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
            >
              Usar plantilla de plan
            </Link>
            <Link
              href={`/dashboard/patients/${id}/onboarding`}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
            >
              Enviar cuestionario
            </Link>
            <a
              href={`/api/patients/${id}/export`}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
            >
              <Download className="size-4" aria-hidden="true" />
              Exportar todos los datos
            </a>
            <div className="my-1.5 h-px bg-border" />
            {patient.active ? (
              <form action={archiveAction}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
                >
                  <Archive className="size-4" aria-hidden="true" />
                  Archivar paciente
                </button>
              </form>
            ) : (
              <form action={reactivateAction}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reactivar paciente
                </button>
              </form>
            )}
            <div className="my-1.5 h-px bg-border" />
            <DeletePatientDialog
              patientName={patient.full_name}
              deleteAction={deleteAction}
            />
          </Menu>
          <StartConsultationModal
            patientId={id}
            patientName={patient.full_name}
          />
        </div>
      </div>

      {sent ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-glow px-3 py-2 text-sm text-accent"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Mensaje enviado al Daily Coach.
        </p>
      ) : null}
      {ok ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-glow px-3 py-2 text-sm text-accent"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Cambios guardados.
        </p>
      ) : null}
      {errorParam ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {errorParam}
        </p>
      ) : null}

      <PatientTabs tabs={tabs} defaultKey={tab} />
        </div>
      </div>
    </div>
  );
}

// ─────────────────────── Empty state ───────────────────────

function EmptyState({
  id,
  patient,
  lastMeasurement,
}: {
  id: string;
  patient: Record<string, unknown>;
  lastMeasurement: { weight_kg: number | null } | null;
}) {
  const hasFicha = Boolean(
    patient.allergies ||
      patient.medical_conditions ||
      patient.medications ||
      patient.food_preferences,
  );
  const steps = [
    { label: "Datos básicos cargados", done: true },
    { label: "Completar ficha clínica", done: hasFicha },
    { label: "Registrar primera medición", done: Boolean(lastMeasurement) },
    { label: "Armar primer plan", done: false },
  ];

  const known: { label: string; value: string }[] = [];
  if (patient.goal)
    known.push({ label: "Objetivo", value: formatGoal(String(patient.goal)) });
  if (patient.gender)
    known.push({
      label: "Género",
      value: formatGender(String(patient.gender)),
    });
  if (patient.height_cm)
    known.push({ label: "Altura", value: formatCm(Number(patient.height_cm)) });
  if (patient.birth_date)
    known.push({
      label: "Edad",
      value: formatAge(String(patient.birth_date)),
    });
  if (patient.whatsapp_number)
    known.push({ label: "WhatsApp", value: String(patient.whatsapp_number) });

  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <div className="rounded-xl border border-border bg-gradient-to-b from-surface to-surface-soft p-7">
        <p className="kc-eyebrow mb-2">Paciente nuevo</p>
        <h2 className="font-display-sans text-2xl font-semibold tracking-tight text-ink">
          Pongamos a {String(patient.full_name).split(" ")[0]} en marcha
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Cuatro pasos para empezar a acompañar a este paciente.
        </p>
        <ol className="mt-6 space-y-2.5">
          {steps.map((s, i) => (
            <li
              key={s.label}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
            >
              <span
                className={cn(
                  "inline-flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-medium",
                  s.done
                    ? "bg-accent text-white"
                    : "border border-border text-ink-faint",
                )}
              >
                {s.done ? <CheckCircle2 className="size-4" /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-sm",
                  s.done ? "text-ink-muted line-through" : "font-medium text-ink",
                )}
              >
                {s.label}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            href={`/dashboard/patients/${id}/measurements`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            Registrar medición
          </Link>
          <Link
            href={`/dashboard/patients/${id}/plans/new`}
            className={cn(buttonVariants({ variant: "primary", size: "sm" }))}
          >
            <Sparkles aria-hidden="true" />
            Armar primer plan
          </Link>
          <Link
            href="/dashboard/appointments"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            <CalendarPlus aria-hidden="true" />
            Programar primera consulta
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6">
        <p className="kc-eyebrow mb-3">Lo que sabemos hoy</p>
        {known.length > 0 ? (
          <div className="space-y-2.5">
            {known.map((k) => (
              <DataRow key={k.label} label={k.label} value={k.value} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            Aún no hay datos cargados de este paciente.
          </p>
        )}
      </div>
    </div>
  );
}

// ─────────────────────── Subcomponentes ───────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="kc-eyebrow mb-4">{title}</h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-soft p-4">
      <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
        {label}
      </p>
      <p className="mt-1.5 font-mono text-lg font-medium tracking-[-0.02em] text-ink">
        {value}
      </p>
    </div>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}

// ─────────────────────── Helpers ───────────────────────

function buildActivityBars(loggedAts: string[], mealsPerDay: number): number[] {
  const days = 14;
  const counts = new Array<number>(days).fill(0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (const at of loggedAts) {
    const d = new Date(at);
    d.setHours(0, 0, 0, 0);
    const diff = Math.round(
      (today.getTime() - d.getTime()) / (24 * 60 * 60 * 1000),
    );
    if (diff >= 0 && diff < days) {
      const idx = days - 1 - diff;
      counts[idx] = (counts[idx] ?? 0) + 1;
    }
  }
  const denom = Math.max(mealsPerDay, 1);
  return counts.map((c) => Math.min(c / denom, 1));
}

// Iniciales del paciente: primera letra del nombre + primera del apellido
// (p. ej. "Briana Piñón" → "BP"). Si solo hay una palabra, usa sus dos
// primeras letras; si no hay nombre, devuelve "?".
function getInitials(fullName: string | null): string {
  const parts = (fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
}

function formatKg(n: number | null): string {
  return n == null ? "—" : `${Number(n).toFixed(1)} kg`;
}
function formatCm(n: number | null): string {
  return n == null ? "—" : `${Number(n).toFixed(0)} cm`;
}
function formatGender(g: string | null): string {
  if (!g) return "—";
  return { female: "Femenino", male: "Masculino", other: "Otro" }[g] ?? g;
}
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function computeAge(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}
// "Vie 27 jun · 10:00" para la fila de próxima cita del riel.
function formatAppointmentShort(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("es-PE", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  const time = d.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${day} · ${time}`;
}
function formatAge(birthDate: string | null): string {
  if (!birthDate) return "—";
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return `${age} años`;
}
function formatMealType(t: string): string {
  return (
    {
      breakfast: "Desayuno",
      morning_snack: "Media mañana",
      lunch: "Almuerzo",
      afternoon_snack: "Merienda",
      dinner: "Cena",
      evening_snack: "Noche",
    }[t] ?? t
  );
}

function MiniWeightSparkline({
  data,
}: {
  data: Array<{ weight: number; at: string }>;
}) {
  if (data.length < 2) return null;
  const values = data.map((d) => d.weight);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 400;
  const height = 50;
  const padding = 4;
  const stepX = (width - padding * 2) / (values.length - 1);

  const points = values
    .map((v, i) => {
      const x = padding + i * stepX;
      const y = padding + ((max - v) / range) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const delta = last - first;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        preserveAspectRatio="none"
        aria-label="Tendencia de peso reportado por el paciente"
      >
        <polyline
          fill="none"
          stroke="#1F4E3D"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
        <span>
          {min.toFixed(1)} kg → {max.toFixed(1)} kg
        </span>
        <span
          className={
            delta < 0
              ? "font-medium text-accent"
              : delta > 0
                ? "font-medium text-destructive"
                : ""
          }
        >
          {delta > 0 ? "+" : ""}
          {delta.toFixed(1)} kg
        </span>
      </div>
    </div>
  );
}
