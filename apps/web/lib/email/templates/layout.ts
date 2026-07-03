// Layout base para todos los emails transaccionales — branding KCAELUM v8.
// Email-safe: estilos inline, tablas, colores hex literales (los clientes de
// correo no soportan variables CSS ni clases de Tailwind).

const BG = "#F5EFE4"; // cream
const SURFACE = "#FFFFFF";
const ACCENT = "#1F4E3D"; // verde botánico
const INK = "#1A1A1A";
const INK_MUTED = "#6B6B6B";
const BORDER = "#E7DFD0";

export type EmailContent = { subject: string; html: string };

export function emailLayout(opts: {
  preview?: string;
  heading: string;
  bodyHtml: string;
  cta?: { label: string; url: string };
  footerNote?: string;
}): string {
  const { preview, heading, bodyHtml, cta, footerNote } = opts;

  const ctaHtml = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
         <tr><td style="border-radius:8px;background:${ACCENT};">
           <a href="${cta.url}" style="display:inline-block;padding:13px 26px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#F5EFE4;text-decoration:none;border-radius:8px;">${cta.label}</a>
         </td></tr>
       </table>`
    : "";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
</head>
<body style="margin:0;padding:0;background:${BG};">
  ${preview ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}</div>` : ""}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${SURFACE};border:1px solid ${BORDER};border-radius:14px;overflow:hidden;">
        <tr><td style="padding:28px 32px 0 32px;">
          <span style="font-family:Helvetica,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${ACCENT};">KCAELUM NUTRITION</span>
        </td></tr>
        <tr><td style="padding:20px 32px 8px 32px;">
          <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:${INK};">${heading}</h1>
        </td></tr>
        <tr><td style="padding:8px 32px 0 32px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:${INK_MUTED};">
          ${bodyHtml}
          ${ctaHtml}
        </td></tr>
        <tr><td style="padding:24px 32px 28px 32px;border-top:1px solid ${BORDER};margin-top:24px;">
          <p style="margin:0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:${INK_MUTED};">
            ${footerNote ?? "Este es un mensaje automático de tu consultorio en KCAELUM Nutrition."}
          </p>
        </td></tr>
      </table>
      <p style="margin:18px 0 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#9B9B9B;">KCAELUM Nutrition · Plataforma para nutricionistas</p>
    </td></tr>
  </table>
</body>
</html>`;
}
