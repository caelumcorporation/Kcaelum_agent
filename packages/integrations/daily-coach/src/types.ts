// Contratos entre la Plataforma Nutri y el Daily Coach (servicio externo).
//
// Direcciones:
//   - Daily Coach → Plataforma: usa los endpoints HTTP que expone la
//     Plataforma (GET /api/patients/by-phone/{phone}, POST /api/events).
//     Tipos: PatientCardResponse, DailyCoachEvent.
//   - Plataforma → Daily Coach: usa el DailyCoachClient (ver client.ts)
//     que llama a /coach/send-message, /coach/reload-patient, /coach/send-plan.
//
// Autenticación en ambas direcciones: header X-Service-Token = el valor de
// DAILY_COACH_SERVICE_TOKEN (un único token compartido).

// ============================================================
// PLATAFORMA → DAILY COACH (la Plataforma es cliente)
// ============================================================

export type SendMessageRequest = {
  patient_id: string;
  message_text: string;
};

export type ReloadPatientRequest = {
  patient_id: string;
};

export type SendPlanRequest = {
  patient_id: string;
  // Una de las dos debe venir; el DC decide cómo mostrarlas al paciente.
  plan_pdf_url?: string;
  plan_payload?: PlanPayload;
};

export type PlanPayload = {
  plan_id: string;
  title: string;
  description: string | null;
  total_calories: number | null;
  meals: Array<{
    meal_type: string;
    name: string;
    description: string | null;
    calories: number | null;
    items: Array<{
      food_name: string | null;
      quantity_g: number;
      household_measure: string | null;
    }>;
  }>;
};

// ============================================================
// DAILY COACH → PLATAFORMA (el Daily Coach es cliente)
// ============================================================

/**
 * Respuesta de GET /api/patients/by-phone/{phone_e164}
 *
 * El Daily Coach la pide al recibir un mensaje y no encontrar el paciente
 * en su caché. Si la respuesta es 404, el DC le contesta al usuario
 * "no estás registrado" y no opera.
 */
export type PatientCardResponse = {
  patient: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    whatsapp_number: string | null;
    birth_date: string | null;
    gender: string | null;
    initial_weight_kg: number | null;
    height_cm: number | null;
    target_weight_kg: number | null;
    goal: string | null;
    process_stage: string | null;
    last_activity_at: string;
    created_at: string;
  };
  restrictions: {
    allergies: string | null;
    medical_conditions: string | null;
    medications: string | null;
    lesions: string | null;
    food_preferences: string | null;
    food_dislikes: string | null;
  };
  supplements: {
    authorized: string | null;
    prohibited: string | null;
  };
  notes: string | null;
  plan: {
    id: string;
    title: string;
    description: string | null;
    total_calories: number | null;
    target_protein_g: number | null;
    target_carbs_g: number | null;
    target_fat_g: number | null;
    format: string | null;
    start_date: string;
    end_date: string | null;
    generated_by_ai: boolean;
    meals: Array<{
      meal_type: string;
      name: string;
      description: string | null;
      calories: number | null;
      protein_g: number | null;
      carbs_g: number | null;
      fat_g: number | null;
      items: Array<{
        food_id: string | null;
        food_name: string | null;
        custom_name: string | null;
        quantity_g: number;
        household_measure: string | null;
      }>;
    }>;
  } | null;
  professional: {
    id: string;
    full_name: string;
    specialty: string | null;
    whatsapp_number: string | null;
    phone: string | null;
    country: string | null;
    city: string | null;
  } | null;
};

/**
 * Eventos que el Daily Coach emite hacia la Plataforma.
 * Body de POST /api/events.
 *
 * `event_id` es opcional pero recomendado: si el DC reintenta por timeout,
 * la Plataforma puede usarlo para deduplicar (todavía no implementado, la
 * tabla actual no fuerza unicidad, ver TODO en /api/events/route.ts).
 */
export type DailyCoachEvent =
  | {
      event_id?: string;
      type: "conversation_message";
      patient_id: string;
      occurred_at: string;
      data: {
        role: "user" | "assistant";
        content: string;
        message_id_twilio?: string;
      };
    }
  | {
      event_id?: string;
      type: "meal_logged";
      patient_id: string;
      occurred_at: string;
      data: {
        meal_type:
          | "breakfast"
          | "morning_snack"
          | "lunch"
          | "afternoon_snack"
          | "dinner"
          | "evening_snack";
        description: string;
        photo_url?: string;
        followed_plan?: boolean;
        notes?: string;
      };
    }
  | {
      event_id?: string;
      type: "weight_logged";
      patient_id: string;
      occurred_at: string;
      data: {
        weight_kg: number;
        notes?: string;
      };
    }
  | {
      event_id?: string;
      type: "alert_clinical";
      patient_id: string;
      occurred_at: string;
      data: {
        severity: "low" | "medium" | "high";
        symptom: string;
        message: string;
      };
    }
  | {
      event_id?: string;
      type: "alert_tca";
      patient_id: string;
      occurred_at: string;
      data: {
        severity: "high";
        indicators: string[];
        message: string;
      };
    }
  | {
      event_id?: string;
      type: "alert_suplemento_prohibido";
      patient_id: string;
      occurred_at: string;
      data: {
        supplement_name: string;
        message: string;
      };
    }
  | {
      event_id?: string;
      type: "alert_plan_change_request";
      patient_id: string;
      occurred_at: string;
      data: {
        request_summary: string;
        message: string;
      };
    };

export type DailyCoachEventType = DailyCoachEvent["type"];

export type DailyCoachEventResponse = {
  ok: true;
  persisted: {
    table: string;
    id: string;
    [k: string]: unknown;
  };
};

export type DailyCoachErrorResponse = {
  error: string;
  detail?: string;
};
