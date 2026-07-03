import { emailLayout, type EmailContent } from "./layout";

export function welcomeEmail(name?: string | null): EmailContent {
  const greeting = name ? `Hola ${name},` : "Hola,";
  return {
    subject: "Bienvenido a KCAELUM Nutrition",
    html: emailLayout({
      preview: "Tu cuenta de KCAELUM Nutrition está lista.",
      heading: "Tu consultorio está listo",
      bodyHtml: `<p style="margin:0 0 14px 0;">${greeting}</p>
        <p style="margin:0 0 14px 0;">Gracias por unirte a KCAELUM Nutrition. Ya puedes gestionar pacientes, armar planes con IA, agendar consultas y cobrar — todo desde un solo lugar.</p>
        <p style="margin:0;">Para empezar, completa tu perfil y configura tu marca desde el panel.</p>`,
      cta: {
        label: "Ir a mi panel",
        url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/dashboard`,
      },
    }),
  };
}
