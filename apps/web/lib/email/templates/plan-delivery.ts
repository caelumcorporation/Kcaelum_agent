import { emailLayout, type EmailContent } from "./layout";

export function planDeliveryEmail(opts: {
  patientName?: string | null;
  nutriName: string;
  planLink: string;
  planTitle?: string | null;
}): EmailContent {
  const greeting = opts.patientName ? `Hola ${opts.patientName},` : "Hola,";
  const title = opts.planTitle ? ` <strong style="color:#1A1A1A;">${opts.planTitle}</strong>` : "";
  return {
    subject: "Tu plan alimenticio está listo — KCAELUM Nutrition",
    html: emailLayout({
      preview: "Ya puedes ver tu plan alimenticio.",
      heading: "Tu plan está listo",
      bodyHtml: `<p style="margin:0 0 14px 0;">${greeting}</p>
        <p style="margin:0 0 14px 0;"><strong style="color:#1A1A1A;">${opts.nutriName}</strong> preparó tu plan alimenticio${title}. Puedes verlo en línea cuando quieras.</p>
        <p style="margin:0;">Revísalo con calma y consulta cualquier duda con tu nutricionista.</p>`,
      cta: { label: "Ver mi plan", url: opts.planLink },
    }),
  };
}
