// PDF editorial del plan alimentario.
//
// Inspirado en el plan de Milagros Giglio (docs/reference/...): portada con
// nombre del nutri arriba, "PLAN ALIMENTARIO" en versalitas, nombre del
// paciente en serif italica grande, grilla de metadatos. Header y footer
// fijos en cada página con nombre + tagline + paginación. Tabla de macros.
// Comidas con sus items. Firma final.
//
// Dos temas: editorial_dark (referencia) y clinical_light (variante sobria).
// Color de acento, tagline y tema vienen de professionals.* — cada nutri
// configura el suyo en /dashboard/settings.

import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

// ───────── tipos ─────────

type Item = {
  name: string;
  quantity_g: number;
  household_measure: string | null;
};

type Meal = {
  meal_type: string;
  name: string;
  description: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  day_type?: "both" | "training" | "rest";
  scheduled_time?: string | null;
  items: Item[];
};

export type PlanPdfProps = {
  professionalName: string;
  professionalSpecialty?: string | null;
  professionalLicense?: string | null;
  professionalWhatsapp?: string | null;
  patientName: string;
  planTitle: string;
  planDescription: string | null;
  totalCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  startDate: string;
  endDate?: string | null;
  patientGoal?: string | null;
  hasTrainingVariant?: boolean;
  clinicalNotes?: {
    schedule?: string | null;
    non_negotiable?: string | null;
    digestion?: string | null;
    hydration?: string | null;
    consultation?: string | null;
  } | null;
  // Indicaciones clínicas estructuradas (tabla plan_indications, migración 0026).
  indications?: {
    type: string;
    title?: string | null;
    content: string;
  }[] | null;
  meals: Meal[];
  // Branding configurable por el nutri (migración 0010).
  theme?: "editorial_dark" | "clinical_light" | string | null;
  accentColor?: string | null;
  tagline?: string | null;
  // Disclaimer médico-legal. Si el nutri tiene professionals.legal_disclaimer
  // se pasa aquí; si no, se usa el default.
  legalDisclaimer?: string | null;
};

export const DEFAULT_PLAN_DISCLAIMER =
  "Este plan alimentario es orientativo y fue elaborado de forma individual según la información proporcionada. No reemplaza una consulta médica ni el diagnóstico, tratamiento o indicaciones de un profesional de la salud. Ante cualquier síntoma, condición preexistente, embarazo, lactancia o medicación, consulta a tu médico antes de iniciar cambios en tu alimentación.";

// ───────── fuentes ─────────
//
// Cargamos TTFs locales desde apps/web/public/fonts/. Antes intentamos URLs
// remotas (jsDelivr/fontsource) y @react-pdf/renderer tiraba 500 porque esas
// URLs devolvían 404 en runtime. Con archivos locales:
//   - cero dependencia de red en cada render,
//   - sin riesgo de cambios de path en CDNs externos,
//   - render más rápido (sin fetch).
//
// Usamos las versiones variable de Google Fonts (Cormorant Garamond e Inter
// hoy se distribuyen solo como variable; no hay TTF static por peso). Para
// @react-pdf/renderer eso se traduce en registrar el archivo regular como
// `normal` y el italic como `italic`; los pesos bold se renderizan como
// synthetic-bold del motor, suficiente para nuestro uso editorial.

import fs from "node:fs";
import path from "node:path";

// process.cwd() es distinto según cómo se arranque Next:
//   - `pnpm dev` desde la raíz del monorepo  →  cwd = raíz del repo.
//   - `pnpm dev` desde apps/web  →  cwd = apps/web.
//   - Vercel build  →  cwd = directorio del proyecto Next (apps/web).
// Probamos ambos paths y usamos el primero que exista. Si ninguno responde,
// error explícito (mejor que silently 500).
function resolveFontDir(): string {
  const cwd = process.cwd();
  const candidates = [
    path.join(cwd, "public", "fonts"),
    path.join(cwd, "apps", "web", "public", "fonts"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "inter.ttf"))) return dir;
  }
  throw new Error(
    `[plan-pdf] No se encontraron las fuentes. Probé:\n${candidates.join("\n")}`,
  );
}

const FONT_DIR = resolveFontDir();

// Paths absolutos a los TTFs. @react-pdf/renderer detecta que no son URLs
// (no empiezan con http/https) y hace el readFileSync internamente — más
// liviano que cargar los Buffer al import del módulo.
const CORMORANT_REG = path.join(FONT_DIR, "cormorant-garamond.ttf");
const CORMORANT_ITA = path.join(FONT_DIR, "cormorant-garamond-italic.ttf");
const INTER_REG = path.join(FONT_DIR, "inter.ttf");
const INTER_ITA = path.join(FONT_DIR, "inter-italic.ttf");

// IMPORTANTE — Font.register registra en memoria del proceso. Cuando se
// cambia este módulo, el HMR de Next NO re-ejecuta este side-effect: hay
// que reiniciar `pnpm dev`. Font.clear() limpia el registro previo dentro
// del mismo proceso (defensivo).
Font.clear();

Font.register({
  family: "Cormorant",
  fonts: [
    { src: CORMORANT_REG, fontStyle: "normal", fontWeight: 400 },
    { src: CORMORANT_ITA, fontStyle: "italic", fontWeight: 400 },
    { src: CORMORANT_REG, fontStyle: "normal", fontWeight: 700 },
    { src: CORMORANT_ITA, fontStyle: "italic", fontWeight: 700 },
  ],
});

Font.register({
  family: "Inter",
  fonts: [
    { src: INTER_REG, fontStyle: "normal", fontWeight: 400 },
    { src: INTER_REG, fontStyle: "normal", fontWeight: 500 },
    { src: INTER_REG, fontStyle: "normal", fontWeight: 600 },
    { src: INTER_ITA, fontStyle: "italic", fontWeight: 400 },
  ],
});

// ───────── temas ─────────

type Theme = {
  bg: string;
  fg: string;
  fgMuted: string;
  fgFaint: string;
  border: string;
  accent: string;
  cardBg: string;
};

function buildTheme(themeKey: string, accent: string): Theme {
  if (themeKey === "clinical_light") {
    return {
      bg: "#FBF8F3",
      fg: "#1A1A1A",
      fgMuted: "#4A4A4A",
      fgFaint: "#888888",
      border: "#E5E0D5",
      accent,
      cardBg: "#FFFFFF",
    };
  }
  // editorial_dark (default)
  return {
    bg: "#1A1A1A",
    fg: "#EFE9DC",
    fgMuted: "#B8B0A0",
    fgFaint: "#6E6960",
    border: "#3A332A",
    accent,
    cardBg: "#231F1A",
  };
}

// ───────── helpers ─────────

const MEAL_LABEL: Record<string, string> = {
  breakfast: "Desayuno",
  morning_snack: "Media mañana",
  lunch: "Almuerzo",
  afternoon_snack: "Merienda",
  dinner: "Cena",
  evening_snack: "Noche",
};

const GOAL_LABEL: Record<string, string> = {
  lose_weight: "Reducción de grasa",
  gain_muscle: "Aumento de masa muscular",
  maintain: "Mantenimiento",
  health: "Salud general",
  sports: "Rendimiento deportivo",
};

function formatDate(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function year(iso: string): string {
  return new Date(iso + "T12:00:00").getFullYear().toString();
}

// ───────── estilos generados según tema ─────────

function buildStyles(theme: Theme) {
  return StyleSheet.create({
    page: {
      backgroundColor: theme.bg,
      color: theme.fg,
      paddingTop: 72,
      paddingBottom: 60,
      paddingHorizontal: 56,
      fontSize: 10,
      fontFamily: "Inter",
    },

    // ----- header / footer fijos -----
    runningHeader: {
      position: "absolute",
      top: 28,
      left: 56,
      right: 56,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      fontSize: 8,
      color: theme.fgMuted,
      letterSpacing: 1.4,
      textTransform: "uppercase",
    },
    runningHeaderAccentLine: {
      marginTop: 6,
      marginHorizontal: 56,
      position: "absolute",
      top: 48,
      left: 0,
      right: 0,
      height: 0.6,
      backgroundColor: theme.accent,
    },
    runningFooter: {
      position: "absolute",
      bottom: 24,
      left: 56,
      right: 56,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      fontSize: 8,
      color: theme.fgFaint,
      letterSpacing: 1.2,
      textTransform: "uppercase",
    },
    runningFooterCenter: {
      flex: 1,
      textAlign: "center",
      fontStyle: "italic",
      color: theme.fgMuted,
      fontFamily: "Cormorant",
      fontSize: 9,
      letterSpacing: 0,
      textTransform: "none",
    },

    // ----- portada -----
    coverWrap: {
      paddingTop: 60,
      paddingBottom: 40,
    },
    coverYear: {
      fontSize: 9,
      color: theme.accent,
      letterSpacing: 3,
      textTransform: "uppercase",
      marginBottom: 6,
    },
    coverEyebrow: {
      fontFamily: "Inter",
      fontSize: 10,
      fontWeight: 500,
      color: theme.fgMuted,
      letterSpacing: 4,
      textTransform: "uppercase",
      marginTop: 40,
    },
    coverEyebrowAccent: {
      width: 36,
      height: 1,
      backgroundColor: theme.accent,
      marginTop: 16,
      marginBottom: 22,
    },
    coverPatientName: {
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontWeight: 400,
      fontSize: 56,
      lineHeight: 1.05,
      color: theme.fg,
    },
    coverPatientNameAccent: {
      width: 110,
      height: 0.6,
      backgroundColor: theme.accent,
      marginTop: 32,
      marginBottom: 20,
    },

    coverMetaGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 32,
      marginTop: 8,
    },
    coverMetaItem: {
      width: 130,
    },
    coverMetaLabel: {
      fontSize: 7.5,
      letterSpacing: 1.6,
      textTransform: "uppercase",
      color: theme.fgFaint,
      marginBottom: 4,
    },
    coverMetaValue: {
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontSize: 14,
      color: theme.fg,
    },

    coverStamp: {
      marginTop: 60,
      fontSize: 7.5,
      letterSpacing: 2,
      textTransform: "uppercase",
      color: theme.fgFaint,
    },

    // ----- sección de carga energética -----
    sectionTitle: {
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontSize: 28,
      color: theme.fg,
      marginBottom: 4,
    },
    sectionEyebrow: {
      fontSize: 8,
      letterSpacing: 2,
      textTransform: "uppercase",
      color: theme.accent,
      marginBottom: 6,
    },
    sectionRule: {
      width: 36,
      height: 0.6,
      backgroundColor: theme.accent,
      marginBottom: 18,
    },
    macrosTable: {
      borderTopWidth: 0.5,
      borderTopColor: theme.border,
      marginTop: 6,
    },
    macroRow: {
      flexDirection: "row",
      borderBottomWidth: 0.5,
      borderBottomColor: theme.border,
      paddingVertical: 12,
      alignItems: "baseline",
    },
    macroLabel: {
      flex: 1.5,
      fontSize: 9,
      letterSpacing: 2,
      textTransform: "uppercase",
      color: theme.fgMuted,
    },
    macroValue: {
      flex: 1,
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontSize: 18,
      color: theme.fg,
      textAlign: "right",
    },

    // ----- comida individual -----
    mealBlock: {
      marginTop: 22,
    },
    mealHeader: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      borderBottomWidth: 0.5,
      borderBottomColor: theme.border,
      paddingBottom: 8,
      marginBottom: 10,
    },
    mealTitle: {
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontSize: 22,
      color: theme.fg,
    },
    mealSubtitle: {
      fontSize: 8,
      letterSpacing: 1.6,
      textTransform: "uppercase",
      color: theme.accent,
    },
    mealMacros: {
      fontFamily: "Inter",
      fontSize: 8,
      color: theme.fgMuted,
      letterSpacing: 0.5,
    },
    mealDescription: {
      fontSize: 9.5,
      color: theme.fgMuted,
      marginTop: 4,
      marginBottom: 6,
      lineHeight: 1.45,
    },
    optionList: {
      marginTop: 6,
    },
    optionRow: {
      flexDirection: "row",
      paddingVertical: 4,
      alignItems: "baseline",
    },
    optionBullet: {
      width: 14,
      fontSize: 9,
      color: theme.accent,
      fontFamily: "Cormorant",
      fontStyle: "italic",
    },
    optionText: {
      flex: 1,
      fontSize: 10,
      color: theme.fg,
      lineHeight: 1.5,
    },
    optionMuted: {
      color: theme.fgMuted,
      fontStyle: "italic",
      fontFamily: "Cormorant",
    },

    // ----- firma -----
    signatureBlock: {
      marginTop: 50,
      paddingTop: 18,
      borderTopWidth: 0.6,
      borderTopColor: theme.accent,
    },
    disclaimerBlock: {
      marginTop: 24,
      paddingTop: 12,
      borderTopWidth: 0.4,
      borderTopColor: theme.fgMuted,
    },
    disclaimerLabel: {
      fontSize: 7,
      letterSpacing: 1.6,
      textTransform: "uppercase",
      color: theme.fgMuted,
      marginBottom: 4,
    },
    disclaimerText: {
      fontFamily: "Inter",
      fontSize: 7.5,
      lineHeight: 1.5,
      color: theme.fgMuted,
    },
    signatureRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
    },
    signatureName: {
      fontFamily: "Cormorant",
      fontStyle: "italic",
      fontSize: 24,
      color: theme.fg,
    },
    signatureMeta: {
      fontSize: 8,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: theme.fgMuted,
      marginTop: 4,
    },
    signatureDate: {
      fontSize: 8,
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: theme.fgFaint,
      textAlign: "right",
    },
  });
}

// ───────── componente principal ─────────

export function PlanPdfDocument(props: PlanPdfProps) {
  const themeKey = props.theme ?? "editorial_dark";
  const accent =
    props.accentColor && /^#[0-9a-fA-F]{6}$/.test(props.accentColor)
      ? props.accentColor
      : "#1F4E3D";
  const theme = buildTheme(themeKey, accent);
  const styles = buildStyles(theme);

  const tagline = (props.tagline ?? "").trim();
  const goalLabel = props.patientGoal
    ? (GOAL_LABEL[props.patientGoal] ?? props.patientGoal)
    : null;
  const vigencia = props.endDate
    ? `${formatDate(props.startDate)} → ${formatDate(props.endDate)}`
    : formatDate(props.startDate);

  return (
    <Document
      author={props.professionalName}
      title={`${props.planTitle} — ${props.patientName}`}
    >
      <Page size="A4" style={styles.page}>
        {/* Header running, fijo en todas las páginas */}
        <View style={styles.runningHeader} fixed>
          <Text>{props.professionalName.toUpperCase()}</Text>
          <Text>PLAN ALIMENTARIO · {year(props.startDate)}</Text>
        </View>
        <View style={styles.runningHeaderAccentLine} fixed />

        {/* PORTADA */}
        <View style={styles.coverWrap}>
          <Text style={styles.coverYear}>{year(props.startDate)}</Text>

          <Text style={styles.coverEyebrow}>Plan alimentario</Text>
          <View style={styles.coverEyebrowAccent} />

          <Text style={styles.coverPatientName}>{props.patientName}</Text>

          <View style={styles.coverPatientNameAccent} />

          <View style={styles.coverMetaGrid}>
            <View style={styles.coverMetaItem}>
              <Text style={styles.coverMetaLabel}>Vigencia</Text>
              <Text style={styles.coverMetaValue}>{vigencia}</Text>
            </View>
            {goalLabel && (
              <View style={styles.coverMetaItem}>
                <Text style={styles.coverMetaLabel}>Objetivo</Text>
                <Text style={styles.coverMetaValue}>{goalLabel}</Text>
              </View>
            )}
            <View style={styles.coverMetaItem}>
              <Text style={styles.coverMetaLabel}>Estructura</Text>
              <Text style={styles.coverMetaValue}>
                {props.meals.length} comidas
              </Text>
            </View>
            <View style={styles.coverMetaItem}>
              <Text style={styles.coverMetaLabel}>Carga energética</Text>
              <Text style={styles.coverMetaValue}>
                {props.totalCalories} kcal
              </Text>
            </View>
          </View>

          <Text style={styles.coverStamp}>
            Documento personal · Uso clínico
          </Text>
        </View>

        {/* CARGA ENERGÉTICA */}
        <View break>
          <Text style={styles.sectionEyebrow}>Carga energética</Text>
          <Text style={styles.sectionTitle}>Macros del plan</Text>
          <View style={styles.sectionRule} />

          {props.planDescription && (
            <Text
              style={{
                fontSize: 10.5,
                color: theme.fgMuted,
                lineHeight: 1.55,
                marginBottom: 16,
                fontStyle: "italic",
                fontFamily: "Cormorant",
              }}
            >
              {props.planDescription}
            </Text>
          )}

          <View style={styles.macrosTable}>
            <MacroRow
              label="Calorías totales"
              value={`${props.totalCalories} kcal`}
              styles={styles}
            />
            <MacroRow
              label="Proteína"
              value={`${props.proteinG} g`}
              styles={styles}
            />
            <MacroRow
              label="Carbohidratos"
              value={`${props.carbsG} g`}
              styles={styles}
            />
            <MacroRow label="Grasa" value={`${props.fatG} g`} styles={styles} />
          </View>
        </View>

        {/* COMIDAS */}
        <View break>
          <Text style={styles.sectionEyebrow}>Plan por comidas</Text>
          <Text style={styles.sectionTitle}>{props.planTitle}</Text>
          <View style={styles.sectionRule} />

          {props.hasTrainingVariant ? (
            <>
              <DaySection
                label="Día entreno"
                meals={props.meals.filter(
                  (m) => m.day_type === "training" || m.day_type === "both",
                )}
                styles={styles}
              />
              <View style={{ marginTop: 24 }} break>
                <DaySection
                  label="Día descanso"
                  meals={props.meals.filter(
                    (m) => m.day_type === "rest" || m.day_type === "both",
                  )}
                  styles={styles}
                />
              </View>
            </>
          ) : (
            props.meals.map((meal, i) => (
              <MealBlock key={i} meal={meal} styles={styles} />
            ))
          )}
        </View>

        {/* INDICACIONES CLÍNICAS (notas fijas + indicaciones estructuradas) */}
        {((props.clinicalNotes &&
          Object.values(props.clinicalNotes).some(
            (v) => typeof v === "string" && v.trim() !== "",
          )) ||
          (props.indications && props.indications.length > 0)) && (
          <View break>
            <Text style={styles.sectionEyebrow}>Indicaciones clínicas</Text>
            <Text style={styles.sectionTitle}>Reglas del plan</Text>
            <View style={styles.sectionRule} />

            {props.clinicalNotes && (
              <ClinicalNotesBlock
                notes={props.clinicalNotes}
                styles={styles}
              />
            )}
            {props.indications && props.indications.length > 0 && (
              <IndicationsBlock
                indications={props.indications}
                styles={styles}
              />
            )}
          </View>
        )}

        {/* FIRMA */}
        <View break wrap={false} style={styles.signatureBlock}>
          <View style={styles.signatureRow}>
            <View>
              <Text style={styles.signatureName}>
                {props.professionalName}
              </Text>
              <Text style={styles.signatureMeta}>
                {[
                  props.professionalSpecialty,
                  props.professionalLicense
                    ? `Lic. ${props.professionalLicense}`
                    : null,
                  props.professionalWhatsapp,
                ]
                  .filter(Boolean)
                  .join("  ·  ")}
              </Text>
            </View>
            <View>
              <Text style={styles.signatureDate}>
                Emitido · {formatDate(props.startDate)}
              </Text>
            </View>
          </View>
        </View>

        {/* DISCLAIMER médico-legal */}
        <View wrap={false} style={styles.disclaimerBlock}>
          <Text style={styles.disclaimerLabel}>Aviso</Text>
          <Text style={styles.disclaimerText}>
            {(props.legalDisclaimer ?? "").trim() || DEFAULT_PLAN_DISCLAIMER}
          </Text>
        </View>

        {/* Footer running, fijo en todas las páginas */}
        <View style={styles.runningFooter} fixed>
          <Text>{props.professionalName.toUpperCase()}</Text>
          <Text style={styles.runningFooterCenter}>
            {tagline ? `“${tagline}”` : ""}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `pág. ${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

// ───────── helpers de render ─────────

type Styles = ReturnType<typeof buildStyles>;

function MacroRow({
  label,
  value,
  styles,
}: {
  label: string;
  value: string;
  styles: Styles;
}) {
  return (
    <View style={styles.macroRow}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value}</Text>
    </View>
  );
}

function MealBlock({ meal, styles }: { meal: Meal; styles: Styles }) {
  const time = meal.scheduled_time
    ? meal.scheduled_time.slice(0, 5)
    : null;
  return (
    <View style={styles.mealBlock} wrap={false}>
      <View style={styles.mealHeader}>
        <View>
          <Text style={styles.mealSubtitle}>
            {MEAL_LABEL[meal.meal_type] ?? meal.meal_type}
            {time ? `  ·  ${time}` : ""}
          </Text>
          <Text style={styles.mealTitle}>{meal.name}</Text>
        </View>
        <Text style={styles.mealMacros}>
          {meal.calories} kcal · P {meal.protein_g}g · C {meal.carbs_g}g · G{" "}
          {meal.fat_g}g
        </Text>
      </View>
      {meal.description && (
        <Text style={styles.mealDescription}>{meal.description}</Text>
      )}
      <View style={styles.optionList}>
        {meal.items.length > 0 ? (
          meal.items.map((it, j) => (
            <View key={j} style={styles.optionRow}>
              <Text style={styles.optionBullet}>—</Text>
              <Text style={styles.optionText}>
                {it.name}
                {it.quantity_g > 0 && (
                  <Text style={styles.optionMuted}>
                    {" "}
                    · {Math.round(it.quantity_g)} g
                  </Text>
                )}
                {it.household_measure && (
                  <Text style={styles.optionMuted}>
                    {" "}
                    · {it.household_measure}
                  </Text>
                )}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[styles.optionText, styles.optionMuted]}>
            Sin items registrados.
          </Text>
        )}
      </View>
    </View>
  );
}

function ClinicalNotesBlock({
  notes,
  styles,
}: {
  notes: NonNullable<PlanPdfProps["clinicalNotes"]>;
  styles: Styles;
}) {
  const sections: Array<{ label: string; value: string | null | undefined }> = [
    { label: "Horarios y frecuencia", value: notes.schedule },
    { label: "Reglas no negociables", value: notes.non_negotiable },
    { label: "Digestión y hábitos", value: notes.digestion },
    { label: "Hidratación", value: notes.hydration },
    { label: "Próxima consulta", value: notes.consultation },
  ];
  return (
    <View>
      {sections.map(({ label, value }, i) => {
        if (!value || value.trim() === "") return null;
        return (
          <View
            key={i}
            style={{ marginTop: 10 }}
            wrap={false}
          >
            <Text style={styles.mealSubtitle}>{label}</Text>
            <Text
              style={{
                fontSize: 10,
                marginTop: 3,
                lineHeight: 1.5,
              }}
            >
              {value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Etiquetas de tipo de indicación para el PDF (espejo de INDICATION_TYPES).
const INDICATION_TYPE_LABEL: Record<string, string> = {
  horarios: "Horarios y frecuencia",
  reglas: "Reglas no negociables",
  digestion: "Digestión y hábitos",
  hidratacion: "Hidratación",
  suplementos: "Suplementos",
  recovery: "Recuperación",
  vino_alcohol: "Vino / alcohol",
  trasnoche: "Trasnoche",
  consulta: "Próxima consulta",
  otros: "Otros",
};

function IndicationsBlock({
  indications,
  styles,
}: {
  indications: NonNullable<PlanPdfProps["indications"]>;
  styles: Styles;
}) {
  return (
    <View>
      {indications.map((ind, i) => (
        <View key={i} style={{ marginTop: 10 }} wrap={false}>
          <Text style={styles.mealSubtitle}>
            {ind.title?.trim() ||
              INDICATION_TYPE_LABEL[ind.type] ||
              "Indicación"}
          </Text>
          <Text style={{ fontSize: 10, marginTop: 3, lineHeight: 1.5 }}>
            {ind.content}
          </Text>
        </View>
      ))}
    </View>
  );
}

function DaySection({
  label,
  meals,
  styles,
}: {
  label: string;
  meals: Meal[];
  styles: Styles;
}) {
  return (
    <View>
      <Text style={styles.sectionEyebrow}>{label}</Text>
      {meals.length === 0 ? (
        <Text style={{ ...styles.mealDescription, marginTop: 6 }}>
          Sin comidas para este tipo de día.
        </Text>
      ) : (
        meals.map((meal, i) => (
          <MealBlock key={i} meal={meal} styles={styles} />
        ))
      )}
    </View>
  );
}
