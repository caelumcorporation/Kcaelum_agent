import { emailLayout, type EmailContent } from "./layout";

// Email que confirma la solicitud de eliminación de cuenta y ofrece el enlace
// para cancelarla dentro del grace period de 30 días.
export function accountDeletionEmail(opts: {
  scheduledAt: string;
  cancelUrl: string;
}): EmailContent {
  const { scheduledAt, cancelUrl } = opts;
  const fecha = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(scheduledAt));

  return {
    subject: "Tu cuenta KCAELUM se eliminará en 30 días",
    html: emailLayout({
      preview: `Tu cuenta se eliminará el ${fecha}. Tienes 30 días para cancelar.`,
      heading: `Tu cuenta se eliminará el ${fecha}`,
      bodyHtml: `<p style="margin:0 0 14px 0;">Recibimos tu solicitud para eliminar tu cuenta de KCAELUM Nutrition. Tienes 30 días para cancelar si fue un error.</p>
        <p style="margin:0;">Pulsa el botón para cancelar la eliminación y reactivar tu cuenta de inmediato.</p>`,
      cta: { label: "Cancelar eliminación", url: cancelUrl },
      footerNote: `Después del ${fecha}, todos tus pacientes, planes, mediciones y datos se eliminarán permanentemente. Esta acción no se puede deshacer después de esa fecha.`,
    }),
  };
}
