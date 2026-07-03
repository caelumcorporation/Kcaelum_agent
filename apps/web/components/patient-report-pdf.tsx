// PDF sobrio con la lista de pacientes activos del nutri. A diferencia de
// plan-pdf.tsx, NO registra fuentes (Font.register) para no depender de
// archivos .ttf locales: usa las fuentes Helvetica por defecto de
// @react-pdf/renderer. Estructura simple: header con datos del nutri + fecha,
// tabla de pacientes y footer con paginación.

import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

// ───────── tipos ─────────

export type PatientReportRow = {
  fullName: string;
  age: number | null;
  goal: string | null;
  lastMeasuredAt: string | null;
  lastWeightKg: number | null;
  planTitle: string | null;
};

export type PatientReportPdfProps = {
  professionalName: string;
  professionalSpecialty: string | null;
  professionalLicense: string | null;
  generatedAt: string; // ISO
  patients: PatientReportRow[];
};

// ───────── colores ─────────

const C = {
  bg: "#FFFFFF",
  fg: "#1A1A1A",
  fgMuted: "#4A4A4A",
  fgFaint: "#888888",
  accent: "#1F4E3D",
  border: "#E5E0D5",
} as const;

// ───────── helpers ─────────

const GOAL_LABEL: Record<string, string> = {
  lose_weight: "Bajar de peso",
  gain_muscle: "Ganar músculo",
  maintain: "Mantener",
  health: "Salud",
  sports: "Deporte",
};

function formatGoal(goal: string | null): string {
  if (!goal) return "—";
  return GOAL_LABEL[goal] ?? goal;
}

function formatDateLong(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatLastMeasurement(row: PatientReportRow): string {
  if (!row.lastMeasuredAt) return "—";
  const date = formatDateShort(row.lastMeasuredAt);
  if (row.lastWeightKg != null) {
    return `${date} · ${row.lastWeightKg} kg`;
  }
  return date;
}

// ───────── estilos ─────────

const styles = StyleSheet.create({
  page: {
    backgroundColor: C.bg,
    color: C.fg,
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 44,
    fontSize: 9,
  },
  header: {
    marginBottom: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.accent,
  },
  eyebrow: {
    fontSize: 8,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: C.accent,
    marginBottom: 4,
  },
  professionalName: {
    fontSize: 16,
    color: C.fg,
  },
  professionalMeta: {
    fontSize: 8,
    color: C.fgMuted,
    marginTop: 3,
    letterSpacing: 0.4,
  },
  headerRowMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  headerMetaItem: {
    fontSize: 8,
    color: C.fgFaint,
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  // ----- tabla -----
  tableHead: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingBottom: 6,
    marginBottom: 2,
  },
  tableHeadCell: {
    fontSize: 7.5,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: C.fgFaint,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: C.border,
    paddingVertical: 6,
    alignItems: "flex-start",
  },
  cell: {
    fontSize: 9,
    color: C.fg,
  },
  cellMuted: {
    fontSize: 9,
    color: C.fgMuted,
  },
  // Anchos por columna (suman 100).
  colName: { width: "30%", paddingRight: 6 },
  colAge: { width: "10%", paddingRight: 6 },
  colGoal: { width: "18%", paddingRight: 6 },
  colMeas: { width: "22%", paddingRight: 6 },
  colPlan: { width: "20%" },

  empty: {
    marginTop: 24,
    fontSize: 10,
    color: C.fgMuted,
    textAlign: "center",
  },

  footer: {
    position: "absolute",
    bottom: 22,
    left: 44,
    right: 44,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 7.5,
    color: C.fgFaint,
    letterSpacing: 1,
    textTransform: "uppercase",
    borderTopWidth: 0.5,
    borderTopColor: C.border,
    paddingTop: 6,
  },
});

// ───────── componente principal ─────────

export function PatientReportPdfDocument(props: PatientReportPdfProps) {
  const metaLine = [
    props.professionalSpecialty,
    props.professionalLicense ? `Lic. ${props.professionalLicense}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <Document
      author={props.professionalName}
      title={`Reporte de pacientes — ${props.professionalName}`}
    >
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>Reporte de pacientes</Text>
          <Text style={styles.professionalName}>{props.professionalName}</Text>
          {metaLine ? (
            <Text style={styles.professionalMeta}>{metaLine}</Text>
          ) : null}
          <View style={styles.headerRowMeta}>
            <Text style={styles.headerMetaItem}>
              Generado · {formatDateLong(props.generatedAt)}
            </Text>
            <Text style={styles.headerMetaItem}>
              {props.patients.length}{" "}
              {props.patients.length === 1 ? "paciente" : "pacientes"} activos
            </Text>
          </View>
        </View>

        {/* Tabla */}
        <View style={styles.tableHead} fixed>
          <Text style={[styles.tableHeadCell, styles.colName]}>Nombre</Text>
          <Text style={[styles.tableHeadCell, styles.colAge]}>Edad</Text>
          <Text style={[styles.tableHeadCell, styles.colGoal]}>Objetivo</Text>
          <Text style={[styles.tableHeadCell, styles.colMeas]}>
            Última medición
          </Text>
          <Text style={[styles.tableHeadCell, styles.colPlan]}>
            Plan vigente
          </Text>
        </View>

        {props.patients.length === 0 ? (
          <Text style={styles.empty}>No tienes pacientes activos.</Text>
        ) : (
          props.patients.map((p, i) => (
            <View key={i} style={styles.row} wrap={false}>
              <Text style={[styles.cell, styles.colName]}>{p.fullName}</Text>
              <Text style={[styles.cellMuted, styles.colAge]}>
                {p.age != null ? `${p.age} a` : "—"}
              </Text>
              <Text style={[styles.cellMuted, styles.colGoal]}>
                {formatGoal(p.goal)}
              </Text>
              <Text style={[styles.cellMuted, styles.colMeas]}>
                {formatLastMeasurement(p)}
              </Text>
              <Text style={[styles.cellMuted, styles.colPlan]}>
                {p.planTitle && p.planTitle.trim() !== "" ? p.planTitle : "—"}
              </Text>
            </View>
          ))
        )}

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text>{props.professionalName.toUpperCase()}</Text>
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
