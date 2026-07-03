import { emailLayout, type EmailContent } from "./layout";

// Nota: el correo de recovery lo dispara Supabase Auth de forma nativa cuando
// el SMTP custom (Resend) está configurado en el dashboard. Esta plantilla
// queda disponible para envíos manuales o como referencia de branding.
export function passwordResetEmail(resetUrl: string): EmailContent {
  return {
    subject: "Restablece tu contraseña — KCAELUM Nutrition",
    html: emailLayout({
      preview: "Enlace para crear una nueva contraseña.",
      heading: "Restablece tu contraseña",
      bodyHtml: `<p style="margin:0 0 14px 0;">Recibimos una solicitud para restablecer la contraseña de tu cuenta.</p>
        <p style="margin:0;">Haz click en el botón para crear una nueva. Si no fuiste tú, ignora este correo: tu contraseña no cambiará.</p>`,
      cta: { label: "Crear nueva contraseña", url: resetUrl },
      footerNote: "El enlace caduca en una hora por seguridad.",
    }),
  };
}
