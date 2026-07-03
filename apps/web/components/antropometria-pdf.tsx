// Bug #13.7 · PDF "Reporte de medidas" del paciente.
//
// Listado completo de mediciones antropométricas del paciente: últimas N
// mediciones en tabla comparativa con todos los indicadores (peso, talla,
// IMC, perímetros, pliegues 9 ISAK, diámetros, derivados). Cabecera con
// datos del nutri + paciente + rango. Sin Font.register: usa Helvetica
// default para evitar problemas de jsDelivr / Buffer-as-src.
//
// Patrón: similar a patient-report-pdf.tsx. Server-only (renderToBuffer en
// el route handler /api/patients/[id]/antropometria/pdf).

import * as React from "react";
import {
  Circle,
  Document,
  G,
  Line,
  Page,
  Path,
  Polyline,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";

// `Text` de @react-pdf/renderer acepta una unión `TextProps | SVGTextProps`,
// y TypeScript no puede inferir la variante SVG cuando se pasan `x`/`y`/
// `fontSize` como props directas. Wrapper tipado para uso dentro de <Svg>.
const SvgText = Text as unknown as React.ComponentType<{
  x?: string | number;
  y?: string | number;
  fill?: string;
  fontSize?: number | string;
  style?: Record<string, unknown>;
  children?: React.ReactNode;
}>;

// ───────── tipos ─────────

export type AntropometriaMeasurement = {
  measuredAt: string; // ISO
  weightKg: number | null;
  heightCm: number | null;
  bodyFatPercent: number | null;
  // perímetros (cm)
  waistCm: number | null;
  hipCm: number | null;
  armRelaxedCm: number | null; // arm_cm en BD
  armFlexedCm: number | null; // biceps_flexed_cm en BD
  forearmCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  neckCm: number | null;
  chestCm: number | null;
  // pliegues (mm) ISAK
  tricepMm: number | null;
  bicepMm: number | null;
  subscapularMm: number | null;
  suprailiacMm: number | null;
  abdominalMm: number | null;
  thighSkinfoldMm: number | null;
  axilarMedialMm: number | null;
  musloMedialMm: number | null;
  toraxMm: number | null;
  // diámetros (cm)
  humerusDiameterCm: number | null;
  femurDiameterCm: number | null;
  // derivados cacheados
  ica: number | null;
  icc: number | null;
  fatMassKg: number | null;
  fatFreeMassKg: number | null;
  leanBodyMassKg: number | null;
  residualMassKg: number | null;
  bodyWaterTotalKg: number | null;
  idealWeightKg: number | null;
  source: string | null;
};

export type AntropometriaPdfProps = {
  professionalName: string;
  professionalSpecialty: string | null;
  professionalLicense: string | null;
  patientName: string;
  patientSex: "M" | "F" | null;
  patientAgeYears: number | null;
  generatedAt: string; // ISO
  measurements: AntropometriaMeasurement[]; // ordenadas más recientes primero, máximo 5 columnas para que entre en A4
};

// ───────── colores ─────────

const C = {
  bg: "#FFFFFF",
  fg: "#1A1A1A",
  fgMuted: "#4A4A4A",
  fgFaint: "#888888",
  accent: "#1F4E3D",
  border: "#E5E0D5",
  borderSoft: "#F2EDE2",
  rowAlt: "#FBF7EC",
  warn: "#B08D2E", // ámbar oficial (globals.css --warn)
} as const;

// ───────── helpers ─────────

function formatDateLong(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-PE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    });
  } catch {
    return iso;
  }
}

function fmt(value: number | null | undefined, decimals = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(decimals);
}


function classifyBmi(bmi: number | null): string {
  if (bmi == null) return "—";
  if (bmi < 18.5) return "Bajo peso";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Sobrepeso";
  if (bmi < 35) return "Obesidad I";
  if (bmi < 40) return "Obesidad II";
  return "Obesidad III";
}

function bmiOf(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

// ───────── stylesheet ─────────

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.bg,
    color: C.fg,
    fontSize: 9,
    fontFamily: "Helvetica",
    paddingTop: 38,
    paddingBottom: 44,
    paddingHorizontal: 36,
  },
  // header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 16,
  },
  headerLeft: { maxWidth: 320 },
  brand: {
    fontSize: 9,
    color: C.accent,
    letterSpacing: 2,
    marginBottom: 6,
    fontFamily: "Helvetica-Bold",
  },
  reportTitle: {
    fontSize: 18,
    color: C.fg,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  patientLine: { fontSize: 11, color: C.fgMuted },
  headerRight: { alignItems: "flex-end", maxWidth: 200 },
  headerRightLabel: {
    fontSize: 7,
    color: C.fgFaint,
    letterSpacing: 1,
    marginBottom: 2,
    textTransform: "uppercase",
  },
  headerRightValue: { fontSize: 10, color: C.fg, marginBottom: 4 },

  // resumen del último estado
  summary: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: C.rowAlt,
    borderWidth: 1,
    borderColor: C.borderSoft,
    borderRadius: 4,
    padding: 10,
  },
  summaryLabel: {
    fontSize: 7,
    color: C.fgFaint,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    color: C.fg,
    fontFamily: "Helvetica-Bold",
  },
  summaryHint: { fontSize: 8, color: C.fgMuted, marginTop: 2 },

  // sección
  sectionTitle: {
    fontSize: 10,
    color: C.accent,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
    marginTop: 10,
    marginBottom: 6,
  },

  // tabla
  table: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 3,
    marginBottom: 8,
  },
  thead: {
    flexDirection: "row",
    backgroundColor: C.rowAlt,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  th: {
    fontSize: 7.5,
    color: C.fgFaint,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
    padding: 5,
    flex: 1,
    textAlign: "right",
  },
  thFirst: { flex: 1.6, textAlign: "left" },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.borderSoft,
  },
  rowAlt: { backgroundColor: C.rowAlt },
  td: {
    fontSize: 8.5,
    color: C.fg,
    padding: 5,
    flex: 1,
    textAlign: "right",
  },
  tdFirst: { flex: 1.6, textAlign: "left", color: C.fgMuted },

  footer: {
    position: "absolute",
    bottom: 22,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: C.border,
    fontSize: 7.5,
    color: C.fgFaint,
  },

  // ───────── charts de evolución ─────────
  chartsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  chartCard: {
    flex: 1,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 4,
    padding: 8,
  },
  chartTitle: {
    fontSize: 8,
    color: C.fgFaint,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  chartSvg: {
    width: "100%",
    height: 90,
  },
  chartEmpty: {
    height: 90,
    alignItems: "center",
    justifyContent: "center",
  },
  chartFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 0.5,
    borderTopColor: C.borderSoft,
  },
  chartFooterItem: {
    fontSize: 7.5,
    color: C.fgMuted,
  },
});

// ───────── helpers SVG para gráficos de evolución ─────────

// Punto de la serie temporal: x = índice en el array (0..N-1), y = valor.
type SeriesPoint = { x: number; y: number; label: string };

// Construye los puntos de una serie filtrando nulls y armando label de fecha
// corta (dd/mm). Mantiene el orden cronológico (más vieja → más nueva).
function buildSeries(
  measurements: AntropometriaMeasurement[],
  pick: (m: AntropometriaMeasurement) => number | null,
): SeriesPoint[] {
  // Las mediciones vienen más recientes primero, las invertimos para
  // pintar de izquierda (vieja) a derecha (actual).
  const ordered = [...measurements].reverse();
  const out: SeriesPoint[] = [];
  ordered.forEach((m, i) => {
    const v = pick(m);
    if (v == null || Number.isNaN(v)) return;
    out.push({
      x: i,
      y: v,
      label: formatDateShort(m.measuredAt),
    });
  });
  return out;
}

// Escala el valor de dominio a pixel dentro del viewBox.
function scale(
  value: number,
  domainMin: number,
  domainMax: number,
  rangeMin: number,
  rangeMax: number,
): number {
  if (domainMax === domainMin) return (rangeMin + rangeMax) / 2;
  return (
    rangeMin +
    ((value - domainMin) / (domainMax - domainMin)) * (rangeMax - rangeMin)
  );
}

// Componente reusable de gráfico de evolución con área + línea + puntos +
// línea de referencia opcional. Usa SVG nativo de @react-pdf/renderer.
type EvolutionChartProps = {
  title: string;
  points: SeriesPoint[];
  unit: string;
  /** Color de la serie (línea + relleno). Hex. Default verde botánico. */
  color?: string;
  /** Línea horizontal de umbral clínico (ej. "25% Sobrepeso"). */
  threshold?: { value: number; label: string };
  /** Texto debajo del gráfico con Inicio · Actual · Δ. */
  footer?: { label: string; value: string }[];
  /** Decimales para los labels de valor. */
  decimals?: number;
};

function EvolutionChart({
  title,
  points,
  unit,
  color = C.accent,
  threshold,
  footer,
  decimals = 1,
}: EvolutionChartProps) {
  // Sin datos o solo 1 punto → mensaje placeholder.
  if (points.length < 2) {
    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>{title}</Text>
        <View style={styles.chartEmpty}>
          <Text style={{ fontSize: 8, color: C.fgFaint }}>
            {points.length === 0
              ? "Sin datos suficientes para graficar."
              : "Se necesitan 2 o más mediciones para mostrar evolución."}
          </Text>
        </View>
      </View>
    );
  }

  // Viewbox: 500 x 110 (sin padding interno, los ejes son el borde).
  const VB_W = 500;
  const VB_H = 110;
  const PADDING_X = 30; // espacio para labels Y a la izq + buffer a la der
  const PADDING_Y = 16; // espacio arriba para el último valor + abajo para fechas

  // Dominio X: 0..N-1. Dominio Y: min..max con 10% de holgura.
  const xMin = 0;
  const xMax = points.length - 1;
  const ys = points.map((p) => p.y);
  const yMin = Math.min(...ys, threshold ? threshold.value : Infinity);
  const yMax = Math.max(...ys, threshold ? threshold.value : -Infinity);
  const ySpan = yMax - yMin || 1;
  const yDomMin = yMin - ySpan * 0.1;
  const yDomMax = yMax + ySpan * 0.18; // más holgura arriba para el label

  // Path del área (cierra abajo) y del trazo (línea continua arriba).
  const px = (x: number) =>
    scale(x, xMin, xMax, PADDING_X, VB_W - 10);
  const py = (y: number) =>
    scale(y, yDomMin, yDomMax, VB_H - PADDING_Y, PADDING_Y);

  const linePoints = points.map((p) => `${px(p.x)},${py(p.y)}`).join(" ");

  // Path del área: empieza desde el primer punto, recorre la línea, baja
  // al eje X (Y = VB_H - PADDING_Y) y cierra.
  const firstX = px(points[0]!.x);
  const lastX = px(points[points.length - 1]!.x);
  const baselineY = VB_H - PADDING_Y;
  const areaPath = `M ${firstX},${baselineY} L ${points
    .map((p) => `${px(p.x)},${py(p.y)}`)
    .join(" L ")} L ${lastX},${baselineY} Z`;

  const lastPoint = points[points.length - 1]!;

  return (
    <View style={styles.chartCard}>
      <Text style={styles.chartTitle}>{title}</Text>
      <Svg viewBox={`0 0 ${VB_W} ${VB_H}`} style={styles.chartSvg}>
        {/* Grid horizontal sutil: 3 líneas guía */}
        {[0.25, 0.5, 0.75].map((p, i) => {
          const y = PADDING_Y + (VB_H - 2 * PADDING_Y) * p;
          return (
            <Line
              key={`grid-${i}`}
              x1={PADDING_X}
              y1={y}
              x2={VB_W - 10}
              y2={y}
              stroke={C.borderSoft}
              strokeWidth={0.5}
              strokeDasharray="2 2"
            />
          );
        })}

        {/* Línea de referencia clínica (umbral) */}
        {threshold ? (
          <G>
            <Line
              x1={PADDING_X}
              y1={py(threshold.value)}
              x2={VB_W - 10}
              y2={py(threshold.value)}
              stroke={C.warn}
              strokeWidth={0.8}
              strokeDasharray="3 3"
            />
            <SvgText
              x={PADDING_X + 4}
              y={py(threshold.value) - 3}
              fill={C.warn}
              fontSize={7}
            >
              {threshold.label}
            </SvgText>
          </G>
        ) : null}

        {/* Área rellena */}
        <Path d={areaPath} fill={color} fillOpacity={0.14} />
        {/* Línea principal */}
        <Polyline
          points={linePoints}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
        />
        {/* Puntos */}
        {points.map((p, i) => (
          <Circle
            key={`pt-${i}`}
            cx={px(p.x)}
            cy={py(p.y)}
            r={i === points.length - 1 ? 2.6 : 1.6}
            fill={color}
          />
        ))}

        {/* Label del último valor */}
        <SvgText
          x={px(lastPoint.x) - 4}
          y={py(lastPoint.y) - 5}
          fill={color}
          fontSize={8}
        >
          {lastPoint.y.toFixed(decimals)}
          {unit}
        </SvgText>

        {/* Eje X: fechas de primer y último punto */}
        <SvgText
          x={firstX}
          y={VB_H - 3}
          fill={C.fgFaint}
          fontSize={6.5}
        >
          {points[0]!.label}
        </SvgText>
        <SvgText
          x={lastX - 18}
          y={VB_H - 3}
          fill={C.fgFaint}
          fontSize={6.5}
        >
          {lastPoint.label}
        </SvgText>

        {/* Eje Y: min y max */}
        <SvgText
          x={2}
          y={py(yMax) + 3}
          fill={C.fgFaint}
          fontSize={6.5}
        >
          {yMax.toFixed(decimals)}
        </SvgText>
        <SvgText
          x={2}
          y={py(yMin) + 3}
          fill={C.fgFaint}
          fontSize={6.5}
        >
          {yMin.toFixed(decimals)}
        </SvgText>
      </Svg>
      {footer && footer.length > 0 ? (
        <View style={styles.chartFooter}>
          {footer.map((f, i) => (
            <Text key={`f-${i}`} style={styles.chartFooterItem}>
              <Text style={{ color: C.fgFaint }}>{f.label} </Text>
              <Text style={{ color: C.fg, fontFamily: "Helvetica-Bold" }}>
                {f.value}
              </Text>
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// Threshold sugerido para % grasa según sexo (ACSM aceptable+).
function bodyFatThreshold(sex: "M" | "F" | null): { value: number; label: string } | undefined {
  if (sex === "F") return { value: 32, label: "32% obesidad (F · ACSM)" };
  if (sex === "M") return { value: 25, label: "25% obesidad (M · ACSM)" };
  return undefined;
}

// ───────── componente ─────────

export function AntropometriaPdfDocument(props: AntropometriaPdfProps) {
  const {
    professionalName,
    professionalSpecialty,
    professionalLicense,
    patientName,
    patientSex,
    patientAgeYears,
    generatedAt,
    measurements,
  } = props;

  // Toma hasta 5 mediciones (más reciente primero), las invierte para mostrar
  // cronológicamente de izquierda a vieja a derecha a actual.
  const cols = measurements.slice(0, 5).reverse();
  const last = measurements[0] ?? null;
  const first = measurements[measurements.length - 1] ?? null;

  // Δ peso y Δ %grasa total
  const deltaWeight =
    last?.weightKg != null && first?.weightKg != null
      ? last.weightKg - first.weightKg
      : null;
  const deltaFat =
    last?.bodyFatPercent != null && first?.bodyFatPercent != null
      ? last.bodyFatPercent - first.bodyFatPercent
      : null;
  const currentBmi = bmiOf(last?.weightKg ?? null, last?.heightCm ?? null);

  // Filas de la tabla. Cada fila: label + valor por columna.
  type RowDef = {
    label: string;
    get: (m: AntropometriaMeasurement) => string;
    section?: string;
  };

  const rows: RowDef[] = [
    // BÁSICAS
    { label: "Peso (kg)", get: (m) => fmt(m.weightKg), section: "Básicas" },
    { label: "Talla (cm)", get: (m) => fmt(m.heightCm) },
    {
      label: "IMC (kg/m²)",
      get: (m) => fmt(bmiOf(m.weightKg, m.heightCm)),
    },
    { label: "% Grasa", get: (m) => fmt(m.bodyFatPercent) },

    // PERÍMETROS
    { label: "Cintura (cm)", get: (m) => fmt(m.waistCm), section: "Perímetros" },
    { label: "Cadera (cm)", get: (m) => fmt(m.hipCm) },
    { label: "Brazo relajado (cm)", get: (m) => fmt(m.armRelaxedCm) },
    { label: "Brazo flexionado (cm)", get: (m) => fmt(m.armFlexedCm) },
    { label: "Antebrazo (cm)", get: (m) => fmt(m.forearmCm) },
    { label: "Muslo (cm)", get: (m) => fmt(m.thighCm) },
    { label: "Pantorrilla (cm)", get: (m) => fmt(m.calfCm) },
    { label: "Cuello (cm)", get: (m) => fmt(m.neckCm) },
    { label: "Pecho (cm)", get: (m) => fmt(m.chestCm) },

    // PLIEGUES
    {
      label: "Tricipital (mm)",
      get: (m) => fmt(m.tricepMm),
      section: "Pliegues cutáneos ISAK",
    },
    { label: "Bicipital (mm)", get: (m) => fmt(m.bicepMm) },
    { label: "Subescapular (mm)", get: (m) => fmt(m.subscapularMm) },
    { label: "Suprailíaco (mm)", get: (m) => fmt(m.suprailiacMm) },
    { label: "Abdominal (mm)", get: (m) => fmt(m.abdominalMm) },
    { label: "Muslo (mm)", get: (m) => fmt(m.thighSkinfoldMm) },
    { label: "Axilar medial (mm)", get: (m) => fmt(m.axilarMedialMm) },
    { label: "Muslo medial (mm)", get: (m) => fmt(m.musloMedialMm) },
    { label: "Tórax (mm)", get: (m) => fmt(m.toraxMm) },

    // DIÁMETROS
    {
      label: "Húmero (cm)",
      get: (m) => fmt(m.humerusDiameterCm),
      section: "Diámetros óseos",
    },
    { label: "Fémur (cm)", get: (m) => fmt(m.femurDiameterCm) },

    // DERIVADOS
    {
      label: "ICA (cintura/talla)",
      get: (m) => fmt(m.ica, 2),
      section: "Índices y composición · derivados",
    },
    { label: "ICC (cintura/cadera)", get: (m) => fmt(m.icc, 2) },
    { label: "Masa grasa (kg)", get: (m) => fmt(m.fatMassKg) },
    { label: "Masa libre grasa (kg)", get: (m) => fmt(m.fatFreeMassKg) },
    { label: "Masa magra (kg)", get: (m) => fmt(m.leanBodyMassKg) },
    { label: "Masa residual (kg)", get: (m) => fmt(m.residualMassKg) },
    { label: "Agua corporal (kg)", get: (m) => fmt(m.bodyWaterTotalKg) },
    { label: "Peso ideal (kg)", get: (m) => fmt(m.idealWeightKg) },
  ];

  const sexLabel =
    patientSex === "M" ? "Masculino" : patientSex === "F" ? "Femenino" : "—";
  const ageLabel = patientAgeYears != null ? `${patientAgeYears} años` : "—";

  return (
    <Document
      author={professionalName}
      title={`Reporte de medidas — ${patientName}`}
      subject="Reporte antropométrico"
    >
      <Page size="A4" style={styles.page} wrap>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.brand}>KCAELUM · NUTRITION</Text>
            <Text style={styles.reportTitle}>Reporte de medidas</Text>
            <Text style={styles.patientLine}>
              {patientName} · {sexLabel} · {ageLabel}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.headerRightLabel}>Profesional</Text>
            <Text style={styles.headerRightValue}>{professionalName}</Text>
            {professionalSpecialty ? (
              <Text style={{ fontSize: 8, color: C.fgMuted, marginBottom: 4 }}>
                {professionalSpecialty}
                {professionalLicense ? ` · ${professionalLicense}` : ""}
              </Text>
            ) : null}
            <Text style={styles.headerRightLabel}>Generado</Text>
            <Text style={{ fontSize: 9, color: C.fg }}>
              {formatDateLong(generatedAt)}
            </Text>
          </View>
        </View>

        {/* RESUMEN del estado actual */}
        <View style={styles.summary}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Peso actual</Text>
            <Text style={styles.summaryValue}>
              {fmt(last?.weightKg)}{" "}
              <Text style={{ fontSize: 9, color: C.fgFaint }}>kg</Text>
            </Text>
            {deltaWeight != null ? (
              <Text style={styles.summaryHint}>
                Δ total {deltaWeight > 0 ? "+" : ""}
                {fmt(deltaWeight)} kg
              </Text>
            ) : null}
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>IMC actual</Text>
            <Text style={styles.summaryValue}>{fmt(currentBmi)}</Text>
            <Text style={styles.summaryHint}>{classifyBmi(currentBmi)}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>% grasa</Text>
            <Text style={styles.summaryValue}>{fmt(last?.bodyFatPercent)}%</Text>
            {deltaFat != null ? (
              <Text style={styles.summaryHint}>
                Δ total {deltaFat > 0 ? "+" : ""}
                {fmt(deltaFat)} pts
              </Text>
            ) : null}
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Mediciones</Text>
            <Text style={styles.summaryValue}>{measurements.length}</Text>
            <Text style={styles.summaryHint}>
              últimas {cols.length} en tabla
            </Text>
          </View>
        </View>

        {/* GRÁFICOS DE EVOLUCIÓN */}
        <Text style={styles.sectionTitle}>Evolución</Text>
        <View style={styles.chartsRow}>
          <EvolutionChart
            title="Peso (kg)"
            unit=" kg"
            points={buildSeries(measurements, (m) => m.weightKg)}
            footer={[
              {
                label: "Inicio",
                value: `${fmt(first?.weightKg ?? null)} kg`,
              },
              {
                label: "Actual",
                value: `${fmt(last?.weightKg ?? null)} kg`,
              },
              {
                label: "Δ",
                value:
                  deltaWeight != null
                    ? `${deltaWeight > 0 ? "+" : ""}${fmt(deltaWeight)} kg`
                    : "—",
              },
            ]}
          />
          <EvolutionChart
            title="% grasa corporal"
            unit="%"
            points={buildSeries(measurements, (m) => m.bodyFatPercent)}
            threshold={bodyFatThreshold(patientSex)}
            footer={[
              {
                label: "Inicio",
                value: `${fmt(first?.bodyFatPercent ?? null)}%`,
              },
              {
                label: "Actual",
                value: `${fmt(last?.bodyFatPercent ?? null)}%`,
              },
              {
                label: "Δ",
                value:
                  deltaFat != null
                    ? `${deltaFat > 0 ? "+" : ""}${fmt(deltaFat)} pts`
                    : "—",
              },
            ]}
          />
        </View>

        {/* Segunda fila opcional: cintura + IMC si hay >=2 mediciones con esos datos */}
        <View style={styles.chartsRow}>
          <EvolutionChart
            title="Cintura (cm)"
            unit=" cm"
            points={buildSeries(measurements, (m) => m.waistCm)}
            footer={
              measurements.filter((m) => m.waistCm != null).length >= 2
                ? [
                    {
                      label: "Inicio",
                      value: `${fmt(
                        [...measurements].reverse().find((m) => m.waistCm != null)
                          ?.waistCm ?? null,
                      )} cm`,
                    },
                    {
                      label: "Actual",
                      value: `${fmt(
                        measurements.find((m) => m.waistCm != null)?.waistCm ?? null,
                      )} cm`,
                    },
                  ]
                : undefined
            }
          />
          <EvolutionChart
            title="IMC (kg/m²)"
            unit=""
            points={buildSeries(measurements, (m) =>
              bmiOf(m.weightKg, m.heightCm),
            )}
            threshold={{ value: 25, label: "25 sobrepeso (OMS)" }}
            decimals={1}
            footer={
              currentBmi != null
                ? [
                    {
                      label: "Actual",
                      value: `${fmt(currentBmi)} · ${classifyBmi(currentBmi)}`,
                    },
                  ]
                : undefined
            }
          />
        </View>

        {/* TABLA COMPARATIVA */}
        <Text style={styles.sectionTitle}>Comparativa de mediciones</Text>
        <View style={styles.table}>
          {/* thead */}
          <View style={styles.thead}>
            <Text style={[styles.th, styles.thFirst]}>Indicador</Text>
            {cols.map((m, i) => (
              <Text key={`th-${i}`} style={styles.th}>
                {formatDateShort(m.measuredAt)}
              </Text>
            ))}
          </View>

          {/* rows con headers de sección inline */}
          {rows.map((r, ri) => {
            const isSectionStart = !!r.section;
            return (
              <View key={`r-${ri}`}>
                {isSectionStart ? (
                  <View
                    style={{
                      backgroundColor: C.rowAlt,
                      paddingVertical: 4,
                      paddingHorizontal: 5,
                      borderTopWidth: 1,
                      borderBottomWidth: 1,
                      borderColor: C.borderSoft,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 7,
                        color: C.accent,
                        letterSpacing: 0.8,
                        textTransform: "uppercase",
                        fontFamily: "Helvetica-Bold",
                      }}
                    >
                      {r.section}
                    </Text>
                  </View>
                ) : null}
                <View
                  style={[
                    styles.row,
                    ri % 2 === 0 ? null : styles.rowAlt,
                  ].filter(Boolean) as never}
                >
                  <Text style={[styles.td, styles.tdFirst]}>{r.label}</Text>
                  {cols.map((m, ci) => (
                    <Text key={`td-${ri}-${ci}`} style={styles.td}>
                      {r.get(m)}
                    </Text>
                  ))}
                </View>
              </View>
            );
          })}
        </View>

        <Text
          style={{
            fontSize: 7.5,
            color: C.fgFaint,
            marginTop: 6,
            fontStyle: "italic",
          }}
        >
          {`Datos derivados (IMC, ICA, ICC, masas, agua) se calculan a partir de las medidas registradas y la fórmula activa del paciente. "—" indica falta de dato.`}
        </Text>

        {/* footer */}
        <View style={styles.footer} fixed>
          <Text>
            KCAELUM · {professionalName}
            {professionalLicense ? ` · ${professionalLicense}` : ""}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
