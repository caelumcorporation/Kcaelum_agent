// Etiquetas legibles + índices derivados de los reportes semanales. Compartido
// entre el panel del nutri (ficha) y el comparador antes/después. Los índices
// (ICC, ICT, IMC) NO se almacenan: se calculan al vuelo (SPEC §7).

export const LABELS: Record<string, Record<string, string>> = {
  tipo: { completo: "Completo", solo_medidas: "Solo medidas" },
  frecuencia_pesaje: {
    diario: "A diario",
    interdiario: "Día por medio",
    pocos_dias: "Pocos días",
    no_corresponde: "No corresponde",
    no_lo_hice: "No se pesó",
    omitido: "Sin dato",
  },
  periodo: {
    con_periodo: "Con período",
    premenstrual: "Premenstrual",
    no: "No",
  },
  hambre: {
    mucha_hambre: "Mucha hambre",
    hambre_normal: "Hambre normal",
    poca_hambre: "Poca hambre",
    inapetencia: "Inapetencia",
  },
  relacion_comida: {
    excelente: "Excelente",
    muy_buena: "Muy buena",
    buena: "Buena",
    regular: "Regular",
    mala: "Mala",
    muy_mala: "Muy mala",
  },
  energia: {
    muy_alta: "Muy alta",
    alta: "Alta",
    media: "Media",
    baja: "Baja",
    muy_baja: "Muy baja",
  },
  motivacion: {
    mucha: "Mucha",
    alta: "Alta",
    media: "Media",
    poca: "Poca",
    ninguna: "Ninguna",
  },
  precision_dieta: {
    siempre: "Siempre",
    casi_siempre: "Casi siempre",
    a_veces: "A veces",
    poco: "Poco",
  },
  horarios: {
    siempre: "Siempre",
    casi_siempre: "Casi siempre",
    a_veces: "A veces",
    no: "No",
  },
  adaptacion: {
    muy_facil: "Muy fácil",
    facil: "Fácil",
    regular: "Regular",
    dificil: "Difícil",
    muy_dificil: "Muy difícil",
  },
  digestivo: {
    regular: "Regular",
    irregular: "Irregular",
    estrenimiento: "Estreñimiento",
    diarrea: "Diarrea",
  },
  calidad_sueno: {
    excelente: "Excelente",
    muy_buena: "Muy buena",
    buena: "Buena",
    regular: "Regular",
    mala: "Mala",
    muy_mala: "Muy mala",
  },
  estres: {
    muy_bajo: "Muy bajo",
    bajo: "Bajo",
    medio: "Medio",
    alto: "Alto",
    muy_alto: "Muy alto",
  },
};

export function label(group: string, value: string | null | undefined): string {
  if (value == null) return "—";
  return LABELS[group]?.[value] ?? value;
}

export function toNum(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

// ICC = cintura/cadera. Bandas según sexo (SPEC §7).
export function icc(cintura: number | null, cadera: number | null) {
  if (cintura == null || cadera == null || cadera === 0) return null;
  return Math.round((cintura / cadera) * 1000) / 1000;
}

// ICT = cintura/talla(cm). <0.5 saludable.
export function ict(cintura: number | null, tallaCm: number | null) {
  if (cintura == null || tallaCm == null || tallaCm === 0) return null;
  return Math.round((cintura / tallaCm) * 1000) / 1000;
}

// IMC = peso / talla(m)². Usa el promedio de peso si hay rango.
export function imc(pesoKg: number | null, tallaCm: number | null) {
  if (pesoKg == null || tallaCm == null || tallaCm === 0) return null;
  const m = tallaCm / 100;
  return Math.round((pesoKg / (m * m)) * 10) / 10;
}

export function pesoPromedio(
  min: number | null,
  max: number | null,
): number | null {
  if (min != null && max != null) return Math.round(((min + max) / 2) * 10) / 10;
  return min ?? max;
}

export function bandaIcc(
  valor: number | null,
  gender: string | null,
): "normal" | "vigilancia" | "riesgo" | null {
  if (valor == null) return null;
  if (gender === "female") {
    if (valor < 0.8) return "normal";
    if (valor <= 0.85) return "vigilancia";
    return "riesgo";
  }
  // Hombre / sin dato → usar bandas masculinas.
  if (valor < 0.9) return "normal";
  if (valor <= 1.0) return "vigilancia";
  return "riesgo";
}

export function bandaIct(
  valor: number | null,
): "normal" | "vigilancia" | "riesgo" | null {
  if (valor == null) return null;
  if (valor < 0.5) return "normal";
  if (valor <= 0.6) return "vigilancia";
  return "riesgo";
}

export function bandaImc(
  valor: number | null,
): "normal" | "vigilancia" | "riesgo" | null {
  if (valor == null) return null;
  if (valor < 18.5) return "vigilancia";
  if (valor < 25) return "normal";
  if (valor < 30) return "vigilancia";
  return "riesgo";
}

// Etiqueta corta del tipo de foto.
export const FOTO_LABEL: Record<string, string> = {
  frente: "Frente",
  perfil: "Perfil",
  espalda: "Espalda",
};
