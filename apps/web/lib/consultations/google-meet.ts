import type { createClient } from "@/lib/supabase/server";
import { getValidGoogleAccessToken } from "@/lib/oauth/google-refresh";

// ── Generación de enlaces de Google Meet vía Google Calendar ──────────
//
// Crea un evento en el calendario principal del nutri con una conferencia
// de Google Meet adjunta (conferenceData.createRequest). Devuelve el link
// del Meet y el id del evento. Requiere que el nutri tenga Google vinculado
// (professional_oauth_connections, provider='google') con scope Calendar.

const CALENDAR_EVENTS_ENDPOINT =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1";
const EVENT_DURATION_MIN = 30;
const TIME_ZONE = "America/Lima";

type DbClient = ReturnType<typeof createClient>;

type CreateMeetOpts = {
  patientName: string;
  startISO: string;
  consultationId: string;
};

type CreateMeetResult =
  | { ok: true; meetLink: string; eventId: string }
  | { ok: false; reason: string };

type CalendarEntryPoint = {
  entryPointType?: string;
  uri?: string;
};

type CalendarEventResponse = {
  id?: string;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: CalendarEntryPoint[];
  };
  error?: { message?: string };
};

/**
 * Crea un evento de Calendar con Google Meet y devuelve su enlace. Best-effort:
 * cualquier fallo se reporta como { ok:false, reason } sin lanzar.
 */
export async function createGoogleMeetLink(
  supabase: DbClient,
  professionalId: string,
  opts: CreateMeetOpts,
): Promise<CreateMeetResult> {
  const token = await getValidGoogleAccessToken(supabase, professionalId);
  if (!token) return { ok: false, reason: "google_no_vinculado" };

  const start = new Date(opts.startISO);
  if (Number.isNaN(start.getTime())) {
    return { ok: false, reason: "error_calendar" };
  }
  const end = new Date(start.getTime() + EVENT_DURATION_MIN * 60 * 1000);

  const body = {
    summary: `Consulta · ${opts.patientName}`,
    start: { dateTime: start.toISOString(), timeZone: TIME_ZONE },
    end: { dateTime: end.toISOString(), timeZone: TIME_ZONE },
    conferenceData: {
      createRequest: {
        requestId: `${opts.consultationId}-meet`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    },
  };

  try {
    const res = await fetch(CALENDAR_EVENTS_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as CalendarEventResponse;
    if (!res.ok || !data.id) return { ok: false, reason: "error_calendar" };

    const fromEntryPoints = data.conferenceData?.entryPoints?.find(
      (e) => e.entryPointType === "video",
    )?.uri;
    const meetLink = data.hangoutLink ?? fromEntryPoints ?? null;

    if (!meetLink) return { ok: false, reason: "error_calendar" };

    return { ok: true, meetLink, eventId: data.id };
  } catch {
    return { ok: false, reason: "error_calendar" };
  }
}
