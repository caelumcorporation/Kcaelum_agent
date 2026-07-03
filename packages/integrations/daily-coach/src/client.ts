// Cliente HTTP que la Plataforma usa para hablarle al Daily Coach.
//
// Los endpoints destino están en el servicio Daily Coach (otro repo):
//   POST {DAILY_COACH_BASE_URL}/coach/send-message
//   POST {DAILY_COACH_BASE_URL}/coach/reload-patient/{patient_id}
//   POST {DAILY_COACH_BASE_URL}/coach/send-plan/{patient_id}
//
// Autenticación: header X-Service-Token = DAILY_COACH_SERVICE_TOKEN.
// Mismo token que el DC usa para hablarle a la Plataforma.
//
// Uso típico (desde una Server Action):
//
//   import { DailyCoachClient } from "@plataforma-nutri/integrations-daily-coach";
//
//   const dc = DailyCoachClient.fromEnv();
//   await dc.sendMessage({ patient_id, message_text: "Hola..." });

import type {
  ReloadPatientRequest,
  SendMessageRequest,
  SendPlanRequest,
} from "./types";

export type DailyCoachClientConfig = {
  baseUrl: string;
  serviceToken: string;
};

export class DailyCoachClient {
  constructor(private readonly config: DailyCoachClientConfig) {
    if (!config.baseUrl) {
      throw new Error("DailyCoachClient: baseUrl vacío");
    }
    if (!config.serviceToken) {
      throw new Error("DailyCoachClient: serviceToken vacío");
    }
  }

  static fromEnv(): DailyCoachClient {
    const baseUrl = process.env.DAILY_COACH_BASE_URL;
    const serviceToken = process.env.DAILY_COACH_SERVICE_TOKEN;
    if (!baseUrl || !serviceToken) {
      throw new Error(
        "DailyCoachClient.fromEnv: faltan DAILY_COACH_BASE_URL o DAILY_COACH_SERVICE_TOKEN",
      );
    }
    return new DailyCoachClient({ baseUrl, serviceToken });
  }

  /**
   * El nutri quiere mandar un mensaje proactivo al paciente.
   * Lo enruta a Twilio dentro del Daily Coach.
   */
  async sendMessage(payload: SendMessageRequest): Promise<void> {
    await this.post("/coach/send-message", payload);
  }

  /**
   * El nutri actualizó la ficha del paciente; el DC debe invalidar su caché
   * y volver a leerla en la próxima interacción.
   */
  async reloadPatient(payload: ReloadPatientRequest): Promise<void> {
    await this.post(`/coach/reload-patient/${encodeURIComponent(payload.patient_id)}`, {});
  }

  /**
   * El nutri asignó un plan nuevo. El DC lo notifica al paciente por WhatsApp.
   * Se puede mandar la URL del PDF o el payload completo del plan.
   */
  async sendPlan(payload: SendPlanRequest): Promise<void> {
    const { patient_id, ...body } = payload;
    await this.post(`/coach/send-plan/${encodeURIComponent(patient_id)}`, body);
  }

  // -------- internos --------

  private async post(path: string, body: unknown): Promise<unknown> {
    const url = this.config.baseUrl.replace(/\/+$/, "") + path;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Service-Token": this.config.serviceToken,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `DailyCoach ${path} respondió ${response.status}: ${text.slice(0, 500)}`,
      );
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return response.json();
    }
    return null;
  }
}
