import { z } from "zod";

// Validación del cuestionario de reporte semanal del paciente (SPEC
// docs/reference/SPEC-cuestionario-reporte-semanal.md §3/§4). El front valida
// por conveniencia; esta validación es la autoritativa en el servidor.
//
// `semana_plan` y `fecha_reporte` NO van aquí: se calculan en el servidor a
// partir de `patients.fecha_inicio`. La validación de `periodo` requerido para
// pacientes femeninas también se hace en server (necesita leer el paciente).

export const reporteSemanalSchema = z
  .object({
    tipo: z.enum(["completo", "solo_medidas"]),

    // Período (requerido solo si la paciente es femenina — se valida en server).
    periodo: z.enum(["con_periodo", "premenstrual", "no"]).nullable(),
    periodo_comentario: z.string().max(2000).optional(),

    // Peso (opcional: puede quedar null si la frecuencia indica que no se pesó).
    peso_min: z.number().min(20).max(300).nullable(),
    peso_max: z.number().min(20).max(300).nullable(),
    frecuencia_pesaje: z.enum([
      "diario",
      "interdiario",
      "pocos_dias",
      "no_corresponde",
      "no_lo_hice",
      "omitido",
    ]),
    peso_comentario: z.string().max(2000).optional(),

    // Medidas (cintura y cadera obligatorias siempre).
    cintura: z.number().min(30).max(200),
    cadera: z.number().min(40).max(200),
    brazo_relajado: z.number().min(15).max(80).nullable(),
    brazo_contraido: z.number().min(15).max(80).nullable(),
    muslo: z.number().min(25).max(120).nullable(),

    // Bloque "completo" — todos nullable; si tipo=completo se exige no-null.
    hambre: z
      .enum(["mucha_hambre", "hambre_normal", "poca_hambre", "inapetencia"])
      .nullable(),
    hambre_detalle: z.string().max(1000).optional(),
    relacion_comida: z
      .enum(["excelente", "muy_buena", "buena", "regular", "mala", "muy_mala"])
      .nullable(),
    relacion_comida_comentario: z.string().max(2000).optional(),
    energia: z.enum(["muy_alta", "alta", "media", "baja", "muy_baja"]).nullable(),
    energia_comentario: z.string().max(2000).optional(),
    motivacion: z.enum(["mucha", "alta", "media", "poca", "ninguna"]).nullable(),
    motivacion_comentario: z.string().max(2000).optional(),
    precision_dieta: z
      .enum(["siempre", "casi_siempre", "a_veces", "poco"])
      .nullable(),
    precision_comentario: z.string().max(2000).optional(),
    horarios: z.enum(["siempre", "casi_siempre", "a_veces", "no"]).nullable(),
    horarios_comentario: z.string().max(2000).optional(),
    digestivo: z
      .enum(["regular", "irregular", "estrenimiento", "diarrea"])
      .nullable(),
    digestivo_comentario: z.string().max(2000).optional(),
    adaptacion: z
      .enum(["muy_facil", "facil", "regular", "dificil", "muy_dificil"])
      .nullable(),
    adaptacion_comentario: z.string().max(2000).optional(),
    agua: z.number().min(0).max(10).nullable(),
    alimentos: z.string().max(3000).optional(),
    extra: z.string().max(5000).optional(),

    // Sueño y estrés (paso 5, solo en completo).
    horas_sueno: z.number().min(0).max(24).nullable(),
    calidad_sueno: z
      .enum(["excelente", "muy_buena", "buena", "regular", "mala", "muy_mala"])
      .nullable(),
    calidad_sueno_comentario: z.string().max(2000).optional(),
    estres: z.enum(["muy_bajo", "bajo", "medio", "alto", "muy_alto"]).nullable(),
    estres_comentario: z.string().max(2000).optional(),
  })
  .superRefine((val, ctx) => {
    // peso_min <= peso_max cuando ambos están presentes.
    if (
      val.peso_min != null &&
      val.peso_max != null &&
      val.peso_min > val.peso_max
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "El peso mínimo no puede ser mayor que el máximo.",
        path: ["peso_min"],
      });
    }

    // En modalidad completo, los pills de los pasos 4 y 5 + agua + horas_sueno
    // son obligatorios.
    if (val.tipo === "completo") {
      const requeridos: (keyof typeof val)[] = [
        "hambre",
        "relacion_comida",
        "energia",
        "motivacion",
        "precision_dieta",
        "horarios",
        "digestivo",
        "adaptacion",
        "agua",
        "horas_sueno",
        "calidad_sueno",
        "estres",
      ];
      for (const campo of requeridos) {
        if (val[campo] == null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Campo requerido en reporte completo: ${campo}.`,
            path: [campo],
          });
        }
      }
    }
  });

export type ReporteSemanalInput = z.infer<typeof reporteSemanalSchema>;

// Opciones negativas por pregunta tipo "pill": el follow-up (textarea) solo se
// revela en el cliente cuando se elige una de estas. Es siempre opcional.
export const FOLLOWUP_NEGATIVAS: Record<string, string[]> = {
  periodo: ["con_periodo", "premenstrual"],
  relacion_comida: ["regular", "mala", "muy_mala"],
  energia: ["baja", "muy_baja"],
  motivacion: ["poca", "ninguna"],
  precision_dieta: ["a_veces", "poco"],
  horarios: ["a_veces", "no"],
  adaptacion: ["dificil", "muy_dificil"],
  digestivo: ["irregular", "estrenimiento", "diarrea"],
  calidad_sueno: ["regular", "mala", "muy_mala"],
  estres: ["alto", "muy_alto"],
};
