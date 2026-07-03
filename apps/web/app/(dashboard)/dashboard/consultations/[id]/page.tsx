import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { ConsultationAlerts } from "@/components/dashboard/consultations/alerts";
import {
  AnamnesisTemplatePicker,
  type PickerTemplate,
} from "@/components/dashboard/consultations/anamnesis-template-picker";
import { ConsultationWorkspace } from "@/components/dashboard/consultations/consultation-workspace";
import { type FirstAnamnesisDefaults } from "@/components/dashboard/consultations/first-consult-anamnesis";
import { getConsultationAlerts } from "@/lib/consultations/alerts";
import {
  ConsultationNotesPanel,
  type OnboardingResp,
  type PrevConsultation,
  type ReporteSemanal,
} from "@/components/dashboard/consultations/notes-panel";
import { createClient } from "@/lib/supabase/server";

import {
  createPayPalPayment,
  finalizeConsultation,
  generateMeetForConsultation,
  pauseConsultation,
  discardConsultation,
  recordConsultationPayment,
  prefillFromOnboardingResponse,
  saveAnamnesis,
  autosaveConsultationAnamnesis,
  saveConsultationMeasurement,
  autosaveConsultationMeasurement,
  saveConsultationNotes,
  saveConsultationTasksPatient,
  saveConsultationTasksProfessional,
  saveFirstConsultAnamnesis,
  autosaveFirstConsultAnamnesis,
  scheduleNextConsultation,
} from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ step?: string }>;

const DEFAULT_PAYMENT_METHODS = ["cash", "yape", "plin"];
const DEFAULT_PRICING: Record<string, number> = {
  first: 150,
  control: 80,
  home: 200,
  questionnaire: 60,
};

export default async function ConsultationPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { step } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: consultation } = await supabase
    .from("consultations")
    .select(
      "id, patient_id, professional_id, type, status, started_at, anamnesis_text, steps_completed, video_app, video_link, internal_notes",
    )
    .eq("id", id)
    .maybeSingle();

  if (!consultation) {
    notFound();
  }

  const { data: patient } = await supabase
    .from("patients")
    .select(
      "id, full_name, goal, gender, birth_date, height_cm, initial_weight_kg, allergies, medical_conditions, food_preferences, food_dislikes, whatsapp_number, phone",
    )
    .eq("id", consultation.patient_id)
    .maybeSingle();

  if (!patient) {
    notFound();
  }

  // Modo deportista (B25): flag is_athlete (tolerante) + perfil deportivo, para
  // prellenar el toggle "¿Es deportista?" de la anamnesis.
  const { data: patientAthleteFlag } = await supabase
    .from("patients")
    .select("is_athlete")
    .eq("id", patient.id)
    .maybeSingle();
  const patientIsAthlete = Boolean(
    (patientAthleteFlag as { is_athlete?: boolean } | null)?.is_athlete,
  );
  const { data: athleteProfileRow } = await supabase
    .from("athlete_profiles")
    .select("sport, level, phase, years_training")
    .eq("patient_id", patient.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: activePlan } = await supabase
    .from("meal_plans")
    .select(
      "id, title, total_calories, target_protein_g, target_carbs_g, target_fat_g",
    )
    .eq("patient_id", patient.id)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: lastMeasurement } = await supabase
    .from("measurements")
    .select("measured_at, weight_kg, waist_cm, body_fat_percent")
    .eq("patient_id", patient.id)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Métodos y tarifas (migración 0029). Si las columnas aún no existen,
  // Supabase devuelve error en vez de lanzar: caemos a los defaults.
  let paymentMethods = DEFAULT_PAYMENT_METHODS;
  let pricing = DEFAULT_PRICING;
  let pricingConfigured = false;
  const { data: prof, error: profError } = await supabase
    .from("professionals")
    .select("accepted_payment_methods, consultation_pricing")
    .eq("id", consultation.professional_id)
    .maybeSingle();
  if (!profError && prof) {
    if (Array.isArray(prof.accepted_payment_methods)) {
      paymentMethods = prof.accepted_payment_methods as string[];
    }
    if (prof.consultation_pricing) {
      pricing = prof.consultation_pricing as Record<string, number>;
      pricingConfigured = true;
    }
  }

  // Método de % grasa (consulta separada y tolerante a migración 0056 ausente).
  let bodyFatMethod: string | null = null;
  const { data: bfRow } = await supabase
    .from("professionals")
    .select("body_fat_method")
    .eq("id", consultation.professional_id)
    .maybeSingle();
  if (bfRow && typeof (bfRow as { body_fat_method?: unknown }).body_fat_method === "string") {
    bodyFatMethod = (bfRow as { body_fat_method: string }).body_fat_method;
  }

  // Fórmula de % grasa propia del paciente (migración 0072). Si existe, manda
  // sobre el método global del profesional. Query tolerante: si la columna no
  // está aún, mantenemos el método del profesional.
  const { data: pbf } = await supabase
    .from("patients")
    .select("body_fat_formula")
    .eq("id", patient.id)
    .maybeSingle();
  const patientFormula = (pbf as { body_fat_formula?: unknown } | null)
    ?.body_fat_formula;
  if (typeof patientFormula === "string" && patientFormula.trim() !== "") {
    bodyFatMethod = patientFormula;
  }

  // ¿El nutri tiene PayPal vinculado? Gate del botón "Cobrar con PayPal".
  // Query tolerante: si la migración 0055 (professional_oauth_connections) aún
  // no se aplicó, Supabase devuelve error y caemos a "no vinculado".
  let paypalLinked = false;
  const { data: paypalConn } = await supabase
    .from("professional_oauth_connections")
    .select("id")
    .eq("professional_id", consultation.professional_id)
    .eq("provider", "paypal")
    .maybeSingle();
  if (paypalConn) paypalLinked = true;

  const pricingKey =
    consultation.type === "domicilio"
      ? "home"
      : consultation.type === "cuestionario"
        ? "questionnaire"
        : "control";
  // Solo sugerimos un monto si el profesional configuró sus tarifas; si no,
  // dejamos el campo vacío (sin "montos mágicos" de los defaults).
  const suggestedAmount = pricingConfigured ? (pricing[pricingKey] ?? null) : null;

  // ── Datos para el panel de notas flotantes ──────────────────────────
  // Consultas previas completadas (la más antigua se marca como "Primera").
  const { data: prevRaw } = await supabase
    .from("consultations")
    .select(
      "id, type, status, started_at, completed_at, anamnesis_text, internal_notes, first_visit_motivo, is_first_visit, steps_completed",
    )
    .eq("patient_id", patient.id)
    .neq("id", id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(20);

  const prevList = prevRaw ?? [];

  // Tareas por consulta (migración 0073). Query separada y tolerante: si las
  // columnas aún no existen, Supabase devuelve error en vez de lanzar y el
  // mapa queda vacío (las tareas se muestran como "—" hasta aplicar 0073).
  const tasksById = new Map<
    string,
    { tasksPatient: string | null; tasksProfessional: string | null }
  >();
  if (prevList.length > 0) {
    const { data: tasksRows } = await supabase
      .from("consultations")
      .select("id, tasks_patient, tasks_professional")
      .in(
        "id",
        prevList.map((c) => c.id),
      );
    for (const t of tasksRows ?? []) {
      tasksById.set(t.id as string, {
        tasksPatient: (t.tasks_patient as string | null) ?? null,
        tasksProfessional: (t.tasks_professional as string | null) ?? null,
      });
    }
  }

  const oldestId =
    prevList.length > 0 ? prevList[prevList.length - 1]?.id : undefined;
  const previousConsultations: PrevConsultation[] = prevList.map((c) => {
    const steps = (c.steps_completed as Record<string, unknown>) ?? {};
    const adata =
      (steps.anamnesis_data as {
        reported_compliance?: number | null;
        symptoms?: string[];
        medication_changes?: string | null;
      }) ?? {};
    const tasks = tasksById.get(c.id);
    return {
      id: c.id,
      type: c.type,
      date: c.completed_at ?? c.started_at,
      // Prefiere el flag explícito; cae a "la más antigua es la primera".
      isFirst:
        (c.is_first_visit as boolean | null) ?? c.id === oldestId,
      motivo: (c.first_visit_motivo as string | null) ?? null,
      internalNotes: (c.internal_notes as string | null) ?? null,
      anamnesisText: c.anamnesis_text,
      tasksPatient: tasks?.tasksPatient ?? null,
      tasksProfessional: tasks?.tasksProfessional ?? null,
      reportedCompliance: adata.reported_compliance ?? null,
      symptoms: Array.isArray(adata.symptoms) ? adata.symptoms : [],
      medicationChanges: adata.medication_changes ?? null,
    };
  });

  const { data: reportesRaw } = await supabase
    .from("reportes_semanales")
    .select(
      "id, fecha_reporte, semana_plan, peso_min, peso_max, hambre, energia, digestivo, calidad_sueno, precision_dieta, estres, alimentos",
    )
    .eq("patient_id", patient.id)
    .order("fecha_reporte", { ascending: false })
    .limit(12);

  const reportes: ReporteSemanal[] = (reportesRaw ?? []).map((r) => {
    const partes: string[] = [];
    if (r.energia) partes.push(`energía ${String(r.energia).replace(/_/g, " ")}`);
    if (r.digestivo)
      partes.push(`digestión ${String(r.digestivo).replace(/_/g, " ")}`);
    if (r.calidad_sueno)
      partes.push(`sueño ${String(r.calidad_sueno).replace(/_/g, " ")}`);
    const responses = { ...r } as Record<string, unknown>;
    delete responses.id;
    return {
      id: r.id,
      fecha: r.fecha_reporte,
      semanaPlan: r.semana_plan,
      peso: r.peso_max ?? r.peso_min,
      resumen: partes.length > 0 ? partes.join(" · ") : "Reporte registrado.",
      responses,
    };
  });

  const { data: onboardingsRaw } = await supabase
    .from("onboarding_responses")
    .select("id, status, completed_at, sent_at, responses")
    .eq("patient_id", patient.id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(10);

  const onboardings: OnboardingResp[] = (onboardingsRaw ?? []).map((o) => ({
    id: o.id,
    completedAt: o.completed_at ?? o.sent_at,
    responses: (o.responses as Record<string, unknown>) ?? {},
  }));

  // ── Anamnesis diferencial: detección primera vs control ─────────────
  // Query tolerante: si la migración 0051 aún no se aplicó, las columnas no
  // existen y caemos a la detección por conteo de consultas previas.
  const athleteDefaults = {
    isAthlete: patientIsAthlete,
    athlete: athleteProfileRow
      ? {
          sport: (athleteProfileRow.sport as string | null) ?? null,
          level: (athleteProfileRow.level as string | null) ?? null,
          phase: (athleteProfileRow.phase as string | null) ?? null,
          years_training:
            athleteProfileRow.years_training != null
              ? Number(athleteProfileRow.years_training)
              : null,
        }
      : null,
  };

  // Preferencias/rechazos alimentarios: viven en patients (no en la consulta),
  // así que se prellenan siempre desde la ficha del paciente.
  const foodPreferences =
    (patient as { food_preferences?: string | null }).food_preferences ?? null;
  const foodDislikes =
    (patient as { food_dislikes?: string | null }).food_dislikes ?? null;

  let isFirstFlag: boolean | null = null;
  let firstAnamnesisDefaults: FirstAnamnesisDefaults = {
    motivo: null,
    medicalHistory: null,
    familyHistory: null,
    foodPreferences,
    foodDislikes,
    lifestyle: null,
    previousTreatments: null,
    patientGoals: null,
    expectationsTimeframe: null,
    ...athleteDefaults,
  };
  const { data: fv, error: fvError } = await supabase
    .from("consultations")
    .select(
      "is_first_visit, first_visit_motivo, first_visit_medical_history, first_visit_family_history, first_visit_lifestyle, first_visit_previous_treatments, first_visit_patient_goals, first_visit_expectations_timeframe",
    )
    .eq("id", id)
    .maybeSingle();
  if (!fvError && fv) {
    isFirstFlag = (fv.is_first_visit as boolean | null) ?? null;
    firstAnamnesisDefaults = {
      motivo: (fv.first_visit_motivo as string | null) ?? null,
      medicalHistory:
        (fv.first_visit_medical_history as FirstAnamnesisDefaults["medicalHistory"]) ??
        null,
      familyHistory: (fv.first_visit_family_history as string[] | null) ?? null,
      foodPreferences,
      foodDislikes,
      lifestyle:
        (fv.first_visit_lifestyle as FirstAnamnesisDefaults["lifestyle"]) ??
        null,
      previousTreatments:
        (fv.first_visit_previous_treatments as string | null) ?? null,
      patientGoals: (fv.first_visit_patient_goals as string | null) ?? null,
      expectationsTimeframe:
        (fv.first_visit_expectations_timeframe as string | null) ?? null,
      ...athleteDefaults,
    };
  }
  const isFirstVisit = isFirstFlag ?? previousConsultations.length === 0;

  // Para el quick action "copiar anamnesis anterior" (consulta más reciente).
  const recentPrev = previousConsultations[0];
  const previousAnamnesis = recentPrev
    ? {
        text: recentPrev.anamnesisText,
        compliance: recentPrev.reportedCompliance,
        symptoms: recentPrev.symptoms,
        medicationChanges: recentPrev.medicationChanges,
      }
    : null;

  // Alerta de adherencia: caída entre las dos consultas previas más recientes.
  let adherenceAlert: string | null = null;
  const prevA = previousConsultations[0]?.reportedCompliance;
  const prevB = previousConsultations[1]?.reportedCompliance;
  if (prevA != null && prevB != null && prevB - prevA >= 20) {
    adherenceAlert = `Adherencia bajó ${prevB - prevA}% respecto a la consulta anterior.`;
  }

  // Cuestionario de onboarding completado disponible para pre-llenar.
  const onboardingForPrefill = onboardings[0]
    ? {
        id: onboardings[0].id,
        date: onboardings[0].completedAt
          ? new Date(onboardings[0].completedAt).toLocaleDateString("es-PE", {
              day: "numeric",
              month: "short",
            })
          : "—",
      }
    : null;

  const alerts = await getConsultationAlerts(supabase, id, patient.id);

  // Plantillas de anamnesis del nutri según el tipo de consulta (0052).
  const wantedKind = isFirstVisit ? "first_visit" : "followup";
  const { data: tplData } = await supabase
    .from("anamnesis_templates")
    .select("id, name, sections, is_default, kind")
    .eq("professional_id", consultation.professional_id)
    .in("kind", [wantedKind, "custom"])
    .order("created_at", { ascending: true });
  const anamnesisTemplates: PickerTemplate[] = Array.isArray(tplData)
    ? tplData.map((t) => {
        const r = t as Record<string, unknown>;
        return {
          id: String(r.id),
          name: typeof r.name === "string" ? r.name : "Plantilla",
          sections: Array.isArray(r.sections)
            ? (r.sections as unknown[]).map((s) => String(s))
            : [],
          isDefault: Boolean(r.is_default),
        };
      })
    : [];

  // Tareas de la consulta en curso (migración 0076). Query tolerante: si las
  // columnas no existen aún, caemos a cadenas vacías.
  let initialTasksPatient = "";
  let initialTasksProfessional = "";
  const { data: curTasks } = await supabase
    .from("consultations")
    .select("tasks_patient, tasks_professional")
    .eq("id", id)
    .maybeSingle();
  if (curTasks) {
    initialTasksPatient =
      (curTasks as { tasks_patient?: string | null }).tasks_patient ?? "";
    initialTasksProfessional =
      (curTasks as { tasks_professional?: string | null })
        .tasks_professional ?? "";
  }
  const saveTasksPatientAction = saveConsultationTasksPatient.bind(null, id);
  const saveTasksProfessionalAction = saveConsultationTasksProfessional.bind(
    null,
    id,
  );

  const saveNotesAction = saveConsultationNotes.bind(null, id);
  const saveFirstAnamnesisAction = saveFirstConsultAnamnesis.bind(null, id);
  const autosaveFirstAnamnesisAction = autosaveFirstConsultAnamnesis.bind(
    null,
    id,
  );
  const prefillOnboardingAction = prefillFromOnboardingResponse.bind(
    null,
    id,
    onboardingForPrefill?.id ?? "",
  );

  const initialStep = step ? Number(step) : 0;

  const saveAnamnesisAction = saveAnamnesis.bind(null, id);
  const autosaveAnamnesisAction = autosaveConsultationAnamnesis.bind(null, id);
  const saveMeasurementAction = saveConsultationMeasurement.bind(
    null,
    id,
    patient.id,
  );
  const autosaveMeasurementAction = autosaveConsultationMeasurement.bind(
    null,
    id,
    patient.id,
  );
  const recordPaymentAction = recordConsultationPayment.bind(
    null,
    id,
    patient.id,
  );
  const createPayPalPaymentAction = createPayPalPayment.bind(
    null,
    id,
    patient.id,
  );
  const scheduleNextAction = scheduleNextConsultation.bind(null, id, patient.id);
  const finalizeAction = finalizeConsultation.bind(null, id, patient.id);
  const pauseAction = pauseConsultation.bind(null, id, patient.id);
  const discardAction = discardConsultation.bind(null, id, patient.id);

  return (
    <ConsultationWorkspace
      consultation={{
        id: consultation.id,
        type: consultation.type,
        status: consultation.status,
        started_at: consultation.started_at,
        anamnesis_text: consultation.anamnesis_text,
        video_link: consultation.video_link ?? null,
        steps_completed:
          (consultation.steps_completed as Record<string, unknown>) ?? {},
      }}
      patient={patient}
      patientIsAthlete={patientIsAthlete}
      pricingConfigured={pricingConfigured}
      patientWhatsapp={patient.whatsapp_number ?? patient.phone ?? null}
      activePlan={activePlan}
      lastMeasurement={lastMeasurement}
      paymentMethods={paymentMethods}
      suggestedAmount={suggestedAmount}
      paypalLinked={paypalLinked}
      initialStep={Number.isFinite(initialStep) ? initialStep : 0}
      notesPanel={
        <ConsultationNotesPanel
          initialNotes={consultation.internal_notes ?? ""}
          saveAction={saveNotesAction}
          initialTasksPatient={initialTasksPatient}
          initialTasksProfessional={initialTasksProfessional}
          saveTasksPatient={saveTasksPatientAction}
          saveTasksProfessional={saveTasksProfessionalAction}
          previousConsultations={previousConsultations}
          reportes={reportes}
          onboardings={onboardings}
        />
      }
      alertsBanner={<ConsultationAlerts alerts={alerts} />}
      anamnesisTemplatePicker={
        <AnamnesisTemplatePicker templates={anamnesisTemplates} />
      }
      isFirstVisit={isFirstVisit}
      firstAnamnesisDefaults={firstAnamnesisDefaults}
      previousAnamnesis={previousAnamnesis}
      adherenceAlert={adherenceAlert}
      onboardingForPrefill={onboardingForPrefill}
      bodyFatMethod={bodyFatMethod}
      actions={{
        saveAnamnesis: saveAnamnesisAction,
        autosaveAnamnesis: autosaveAnamnesisAction,
        saveFirstAnamnesis: saveFirstAnamnesisAction,
        autosaveFirstAnamnesis: autosaveFirstAnamnesisAction,
        prefillOnboarding: prefillOnboardingAction,
        saveMeasurement: saveMeasurementAction,
        autosaveMeasurement: autosaveMeasurementAction,
        recordPayment: recordPaymentAction,
        createPayPalPayment: createPayPalPaymentAction,
        scheduleNext: scheduleNextAction,
        finalize: finalizeAction,
        pause: pauseAction,
        discard: discardAction,
        generateMeet: generateMeetForConsultation.bind(null, id),
      }}
    />
  );
}
