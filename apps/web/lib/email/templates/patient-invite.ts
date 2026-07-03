import { emailLayout, type EmailContent } from "./layout";

export function patientInviteEmail(opts: {
  link: string;
  nutriName: string;
  patientName?: string | null;
}): EmailContent {
  const greeting = opts.patientName ? `Hola ${opts.patientName},` : "Hola,";
  return {
    subject: `${opts.nutriName} te invitó a completar tu cuestionario`,
    html: emailLayout({
      preview: "Completa tu cuestionario antes de tu consulta.",
      heading: "Cuéntanos sobre ti",
      bodyHtml: `<p style="margin:0 0 14px 0;">${greeting}</p>
        <p style="margin:0 0 14px 0;"><strong style="color:#1A1A1A;">${opts.nutriName}</strong> te invitó a completar un breve cuestionario antes de tu consulta. Te toma unos minutos y ayuda a preparar tu plan.</p>
        <p style="margin:0;">Puedes guardar y continuar después: tus respuestas quedan registradas.</p>`,
      cta: { label: "Completar cuestionario", url: opts.link },
    }),
  };
}
