-- ============================================
-- 0010 — Branding del nutricionista para el PDF del plan
--
-- Tres campos opcionales en professionals que controlan como se ve el PDF
-- que descarga el paciente. Asi cada nutri tiene "su" PDF y no todos
-- comparten el mismo estilo generico.
--
-- Aditiva, no toca datos existentes (defaults conservadores).
-- ============================================

alter table public.professionals
  -- Tema visual: 'editorial_dark' (fondo oscuro, serif italica, estilo
  -- revista) o 'clinical_light' (fondo blanco, mas sobrio, estilo informe
  -- clinico). El componente PdfDocument elige paleta y tipografias segun
  -- el valor.
  add column if not exists pdf_theme text default 'editorial_dark',

  -- Color de acento usado para versalitas, lineas decorativas y badges
  -- en el PDF. Hex (#RRGGBB). Default: dorado.
  add column if not exists pdf_accent_color text default '#C8A24B',

  -- Frase corta del profesional que aparece en el pie de cada pagina del
  -- PDF (centrado), debajo del nombre. Si esta vacia, se omite el pie de
  -- frase y queda solo el nombre + paginacion.
  add column if not exists pdf_tagline text;

comment on column public.professionals.pdf_theme is
  'Tema visual del PDF del plan. Valores soportados: editorial_dark | clinical_light. Default editorial_dark.';
comment on column public.professionals.pdf_accent_color is
  'Color de acento (hex #RRGGBB) usado en titulos y elementos decorativos del PDF.';
comment on column public.professionals.pdf_tagline is
  'Frase corta del profesional para el pie de pagina del PDF. Ejemplo: "Nutrirse bien no es restriccion, es estrategia".';

-- Si en algun momento queremos enforce un set de valores para pdf_theme,
-- agregar:
--   add constraint pdf_theme_valid check (pdf_theme in ('editorial_dark', 'clinical_light'))
-- Por ahora lo dejamos libre para permitir nuevos temas sin migracion.
