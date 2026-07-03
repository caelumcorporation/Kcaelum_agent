import { emailLayout, type EmailContent } from "./layout";

export function appointmentReminderEmail(opts: {
  patientName?: string | null;
  nutriName: string;
  whenLabel: string; // ej. "mañana martes 22 a las 10:00"
  locationLabel?: string | null;
}): EmailContent {
  const greeting = opts.patientName ? `Hola ${opts.patientName},` : "Hola,";
  const where = opts.locationLabel
    ? `<p style="margin:0 0 14px 0;">Lugar: <strong style="color:#1A1A1A;">${opts.locationLabel}</strong>.</p>`
    : "";
  return {
    subject: "Recordatorio de tu cita — KCAELUM Nutrition",
    html: emailLayout({
      preview: `Tu cita con ${opts.nutriName} es ${opts.whenLabel}.`,
      heading: "Recordatorio de tu cita",
      bodyHtml: `<p style="margin:0 0 14px 0;">${greeting}</p>
        <p style="margin:0 0 14px 0;">Te recordamos tu cita con <strong style="color:#1A1A1A;">${opts.nutriName}</strong> ${opts.whenLabel}.</p>
        ${where}
        <p style="margin:0;">Si no puedes asistir, avísanos con anticipación para reagendar.</p>`,
    }),
  };
}
