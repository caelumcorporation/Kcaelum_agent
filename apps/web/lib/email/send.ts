import { FROM_EMAIL, getResend } from "./resend";
import type { EmailContent } from "./templates/layout";
import { welcomeEmail } from "./templates/welcome";
import { passwordResetEmail } from "./templates/password-reset";
import { patientInviteEmail } from "./templates/patient-invite";
import { appointmentReminderEmail } from "./templates/appointment-reminder";
import { planDeliveryEmail } from "./templates/plan-delivery";
import { accountDeletionEmail } from "./templates/account-deletion";

export type SendResult = { ok: boolean; skipped?: boolean; error?: string };

// Wrapper central de envío. Si RESEND_API_KEY no está configurada, loggea un
// warning y devuelve { ok: false, skipped: true } SIN romper el flujo.
export async function sendEmail(
  to: string,
  content: EmailContent,
): Promise<SendResult> {
  const resend = getResend();
  if (!resend) {
    console.warn(
      `[email] RESEND_API_KEY ausente — no se envió "${content.subject}" a ${to}`,
    );
    return { ok: false, skipped: true };
  }
  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject: content.subject,
      html: content.html,
    });
    if (error) {
      console.error("[email] error de Resend", error);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.error("[email] excepción al enviar", err);
    return { ok: false, error: err instanceof Error ? err.message : "unknown" };
  }
}

// ── Helpers transaccionales ──────────────────────────────────────────────

export function sendWelcomeEmail(to: string, name?: string | null) {
  return sendEmail(to, welcomeEmail(name));
}

export function sendPasswordResetEmail(to: string, resetUrl: string) {
  return sendEmail(to, passwordResetEmail(resetUrl));
}

export function sendPatientInviteEmail(
  to: string,
  link: string,
  nutriName: string,
  patientName?: string | null,
) {
  return sendEmail(to, patientInviteEmail({ link, nutriName, patientName }));
}

export function sendAppointmentReminderEmail(
  to: string,
  opts: {
    patientName?: string | null;
    nutriName: string;
    whenLabel: string;
    locationLabel?: string | null;
  },
) {
  return sendEmail(to, appointmentReminderEmail(opts));
}

export function sendPlanDeliveryEmail(
  to: string,
  opts: {
    patientName?: string | null;
    nutriName: string;
    planLink: string;
    planTitle?: string | null;
  },
) {
  return sendEmail(to, planDeliveryEmail(opts));
}

export function sendAccountDeletionEmail(
  to: string,
  opts: { scheduledAt: string; cancelUrl: string },
) {
  return sendEmail(to, accountDeletionEmail(opts));
}
