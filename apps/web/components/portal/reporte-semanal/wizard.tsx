"use client";

import { useMemo, useState } from "react";
import { Camera, Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import {
  FOLLOWUP_NEGATIVAS,
  reporteSemanalSchema,
} from "@/lib/validation/reporte-semanal";
import { submitReporteSemanal } from "@/app/p/[slug]/portal/[token]/reporte/actions";

type Props = {
  token: string;
  firstName: string;
  isFemale: boolean;
  brandName: string;
  accent: string;
};

type Opt = { value: string; label: string };

// ---- Catálogos de opciones (orden = mejor → peor donde aplica) ----
const TIPO: Opt[] = [
  { value: "completo", label: "Reporte completo (5–8 min)" },
  { value: "solo_medidas", label: "Solo medidas (2–3 min)" },
];
const PERIODO: Opt[] = [
  { value: "con_periodo", label: "Sí, con período" },
  { value: "premenstrual", label: "Días previos" },
  { value: "no", label: "No" },
];
const FRECUENCIA: Opt[] = [
  { value: "diario", label: "A diario" },
  { value: "interdiario", label: "Día por medio" },
  { value: "pocos_dias", label: "Pocos días" },
  { value: "no_corresponde", label: "No corresponde" },
  { value: "no_lo_hice", label: "No me pesé" },
  { value: "omitido", label: "Prefiero no decir" },
];
const HAMBRE: Opt[] = [
  { value: "mucha_hambre", label: "Mucha hambre" },
  { value: "hambre_normal", label: "Hambre normal" },
  { value: "poca_hambre", label: "Poca hambre" },
  { value: "inapetencia", label: "Inapetencia" },
];
const CALIDAD: Opt[] = [
  { value: "excelente", label: "Excelente" },
  { value: "muy_buena", label: "Muy buena" },
  { value: "buena", label: "Buena" },
  { value: "regular", label: "Regular" },
  { value: "mala", label: "Mala" },
  { value: "muy_mala", label: "Muy mala" },
];
const ENERGIA: Opt[] = [
  { value: "muy_alta", label: "Muy alta" },
  { value: "alta", label: "Alta" },
  { value: "media", label: "Media" },
  { value: "baja", label: "Baja" },
  { value: "muy_baja", label: "Muy baja" },
];
const MOTIVACION: Opt[] = [
  { value: "mucha", label: "Mucha" },
  { value: "alta", label: "Alta" },
  { value: "media", label: "Media" },
  { value: "poca", label: "Poca" },
  { value: "ninguna", label: "Ninguna" },
];
const FRECUENCIA_4: Opt[] = [
  { value: "siempre", label: "Siempre" },
  { value: "casi_siempre", label: "Casi siempre" },
  { value: "a_veces", label: "A veces" },
  { value: "poco", label: "Poco" },
];
const HORARIOS: Opt[] = [
  { value: "siempre", label: "Siempre" },
  { value: "casi_siempre", label: "Casi siempre" },
  { value: "a_veces", label: "A veces" },
  { value: "no", label: "No" },
];
const ADAPTACION: Opt[] = [
  { value: "muy_facil", label: "Muy fácil" },
  { value: "facil", label: "Fácil" },
  { value: "regular", label: "Regular" },
  { value: "dificil", label: "Difícil" },
  { value: "muy_dificil", label: "Muy difícil" },
];
const DIGESTIVO: Opt[] = [
  { value: "regular", label: "Regular" },
  { value: "irregular", label: "Irregular" },
  { value: "estrenimiento", label: "Estreñimiento" },
  { value: "diarrea", label: "Diarrea" },
];
const ESTRES: Opt[] = [
  { value: "muy_bajo", label: "Muy bajo" },
  { value: "bajo", label: "Bajo" },
  { value: "medio", label: "Medio" },
  { value: "alto", label: "Alto" },
  { value: "muy_alto", label: "Muy alto" },
];

type FotoState = { file: File | null; sizeKb: number | null; busy: boolean };
const FOTO_VACIA: FotoState = { file: null, sizeKb: null, busy: false };

export function ReporteSemanalWizard({
  token,
  firstName,
  isFemale,
  brandName,
  accent,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [fotos, setFotos] = useState<Record<string, FotoState>>({
    frente: { ...FOTO_VACIA },
    perfil: { ...FOTO_VACIA },
    espalda: { ...FOTO_VACIA },
  });
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const tipo = values.tipo ?? "";
  const esCompleto = tipo === "completo";

  // Pasos visibles según modalidad. 4 y 5 solo en completo.
  const steps = useMemo<number[]>(
    () => (esCompleto ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 6]),
    [esCompleto],
  );
  const stepNum = steps[Math.min(stepIdx, steps.length - 1)] ?? 1;
  const total = steps.length;

  const set = (key: string, val: string) =>
    setValues((v) => ({ ...v, [key]: val }));

  // Compresión client-side de cada foto (no se sube hasta el submit).
  async function onPhoto(tipoFoto: string, file: File | null) {
    if (!file) {
      setFotos((f) => ({ ...f, [tipoFoto]: { ...FOTO_VACIA } }));
      return;
    }
    setFotos((f) => ({
      ...f,
      [tipoFoto]: { file: null, sizeKb: null, busy: true },
    }));
    try {
      const { default: imageCompression } = await import(
        "browser-image-compression"
      );
      const compressed = await imageCompression(file, {
        maxWidthOrHeight: 2000,
        useWebWorker: true,
        fileType: "image/jpeg",
        maxSizeMB: 1,
      });
      setFotos((f) => ({
        ...f,
        [tipoFoto]: {
          file: compressed,
          sizeKb: Math.round(compressed.size / 1024),
          busy: false,
        },
      }));
    } catch {
      // Si la compresión falla, usamos el original (el server re-codifica igual).
      setFotos((f) => ({
        ...f,
        [tipoFoto]: {
          file,
          sizeKb: Math.round(file.size / 1024),
          busy: false,
        },
      }));
    }
  }

  function goNext() {
    setError(null);
    if (stepIdx < steps.length - 1) {
      setStepIdx((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  function goBack() {
    setError(null);
    if (stepIdx > 0) {
      setStepIdx((i) => i - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function onSubmit() {
    setError(null);

    // Pre-validación cliente (el servidor revalida de forma autoritativa).
    const raw = buildRaw(values);
    const result = reporteSemanalSchema.safeParse(raw);
    if (!result.success) {
      setError("Revisa los campos: hay datos incompletos o fuera de rango.");
      return;
    }
    if (isFemale && (values.periodo == null || values.periodo === "")) {
      setError("Indica tu estado de período.");
      return;
    }
    for (const t of ["frente", "perfil", "espalda"] as const) {
      if (!fotos[t]?.file) {
        setError(`Falta la foto de ${t}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(values)) {
        if (v != null && v !== "") fd.append(k, v);
      }
      for (const t of ["frente", "perfil", "espalda"] as const) {
        const file = fotos[t]?.file;
        if (file) fd.append(`foto_${t}`, file, `${t}.jpg`);
      }
      const res = await submitReporteSemanal(token, fd);
      if (res.ok) {
        setDone(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setError(res.message);
      }
    } catch {
      setError("No se pudo enviar el reporte. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) return <Confirmacion firstName={firstName} token={token} />;

  const isLast = stepIdx === steps.length - 1;
  const progreso = ((stepIdx + 1) / total) * 100;

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-6">
      {/* Header sticky con marca + progreso */}
      <header className="sticky top-0 z-10 -mx-4 mb-6 bg-cream/95 px-4 pb-3 pt-2 backdrop-blur">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            {brandName}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            Paso {stepIdx + 1} / {total}
          </p>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-soft">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${progreso}%`, backgroundColor: accent }}
          />
        </div>
      </header>

      {error ? (
        <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {/* --- PASO 1: Bienvenida + identidad + tipo --- */}
      {stepNum === 1 ? (
        <Section
          eyebrow="Bienvenida"
          title={`Hola, ${firstName}`}
          sub="Este reporte le da a tu nutricionista la foto de tu semana. Toma pocos minutos."
        >
          {isFemale ? (
            <Pill
              label="¿Estás con tu período esta semana?"
              required
              options={PERIODO}
              value={values.periodo}
              onChange={(v) => set("periodo", v)}
              followKey="periodo"
              comment={values.periodo_comentario}
              onComment={(v) => set("periodo_comentario", v)}
            />
          ) : null}
          <Pill
            label="¿Qué tipo de reporte quieres enviar?"
            required
            options={TIPO}
            value={values.tipo}
            onChange={(v) => set("tipo", v)}
          />
        </Section>
      ) : null}

      {/* --- PASO 2: Peso --- */}
      {stepNum === 2 ? (
        <Section eyebrow="Peso corporal" title="Tu peso esta semana">
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Peso mínimo (kg)"
              value={values.peso_min}
              onChange={(v) => set("peso_min", v)}
              min={20}
              max={300}
              step={0.1}
            />
            <NumberField
              label="Peso máximo (kg)"
              value={values.peso_max}
              onChange={(v) => set("peso_max", v)}
              min={20}
              max={300}
              step={0.1}
            />
          </div>
          <Pill
            label="¿Con qué frecuencia te pesaste?"
            required
            options={FRECUENCIA}
            value={values.frecuencia_pesaje}
            onChange={(v) => set("frecuencia_pesaje", v)}
          />
          <TextArea
            label="Comentario (opcional)"
            value={values.peso_comentario}
            onChange={(v) => set("peso_comentario", v)}
            max={2000}
          />
        </Section>
      ) : null}

      {/* --- PASO 3: Medidas --- */}
      {stepNum === 3 ? (
        <Section
          eyebrow="Medidas"
          title="Medidas antropométricas (cm)"
          sub="Cintura y cadera son obligatorias. Las demás puedes saltarlas si no las tomaste."
        >
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Cintura"
              required
              value={values.cintura}
              onChange={(v) => set("cintura", v)}
              min={30}
              max={200}
              step={0.1}
            />
            <NumberField
              label="Cadera"
              required
              value={values.cadera}
              onChange={(v) => set("cadera", v)}
              min={40}
              max={200}
              step={0.1}
            />
          </div>
          <SkippableNumber
            label="Brazo relajado"
            field="brazo_relajado"
            values={values}
            set={set}
            min={15}
            max={80}
          />
          <SkippableNumber
            label="Brazo contraído"
            field="brazo_contraido"
            values={values}
            set={set}
            min={15}
            max={80}
          />
          <SkippableNumber
            label="Muslo"
            field="muslo"
            values={values}
            set={set}
            min={25}
            max={120}
          />
        </Section>
      ) : null}

      {/* --- PASO 4: Alimentación y plan (completo) --- */}
      {stepNum === 4 ? (
        <Section eyebrow="Alimentación y plan" title="¿Cómo te fue con el plan?">
          <Pill
            label="Nivel de hambre"
            required
            options={HAMBRE}
            value={values.hambre}
            onChange={(v) => set("hambre", v)}
            followKey="hambre"
            comment={values.hambre_detalle}
            onComment={(v) => set("hambre_detalle", v)}
            commentMax={1000}
          />
          <Pill
            label="Relación con la comida"
            required
            options={CALIDAD}
            value={values.relacion_comida}
            onChange={(v) => set("relacion_comida", v)}
            followKey="relacion_comida"
            comment={values.relacion_comida_comentario}
            onComment={(v) => set("relacion_comida_comentario", v)}
          />
          <Pill
            label="Nivel de energía"
            required
            options={ENERGIA}
            value={values.energia}
            onChange={(v) => set("energia", v)}
            followKey="energia"
            comment={values.energia_comentario}
            onComment={(v) => set("energia_comentario", v)}
          />
          <Pill
            label="Motivación"
            required
            options={MOTIVACION}
            value={values.motivacion}
            onChange={(v) => set("motivacion", v)}
            followKey="motivacion"
            comment={values.motivacion_comentario}
            onComment={(v) => set("motivacion_comentario", v)}
          />
          <Pill
            label="¿Seguiste el plan con precisión?"
            required
            options={FRECUENCIA_4}
            value={values.precision_dieta}
            onChange={(v) => set("precision_dieta", v)}
            followKey="precision_dieta"
            comment={values.precision_comentario}
            onComment={(v) => set("precision_comentario", v)}
          />
          <Pill
            label="¿Respetaste los horarios?"
            required
            options={HORARIOS}
            value={values.horarios}
            onChange={(v) => set("horarios", v)}
            followKey="horarios"
            comment={values.horarios_comentario}
            onComment={(v) => set("horarios_comentario", v)}
          />
          <Pill
            label="¿Cómo fue tu adaptación al plan?"
            required
            options={ADAPTACION}
            value={values.adaptacion}
            onChange={(v) => set("adaptacion", v)}
            followKey="adaptacion"
            comment={values.adaptacion_comentario}
            onComment={(v) => set("adaptacion_comentario", v)}
          />
          <Pill
            label="Digestión"
            required
            options={DIGESTIVO}
            value={values.digestivo}
            onChange={(v) => set("digestivo", v)}
            followKey="digestivo"
            comment={values.digestivo_comentario}
            onComment={(v) => set("digestivo_comentario", v)}
          />
          <NumberField
            label="Agua al día (litros)"
            required
            value={values.agua}
            onChange={(v) => set("agua", v)}
            min={0}
            max={10}
            step={0.1}
          />
          <TextArea
            label="Alimentos a añadir o retirar (opcional)"
            value={values.alimentos}
            onChange={(v) => set("alimentos", v)}
            max={3000}
          />
          <TextArea
            label="Comentario libre (opcional)"
            value={values.extra}
            onChange={(v) => set("extra", v)}
            max={5000}
          />
        </Section>
      ) : null}

      {/* --- PASO 5: Sueño y estrés (completo) --- */}
      {stepNum === 5 ? (
        <Section eyebrow="Sueño y estrés" title="Descanso y bienestar">
          <NumberField
            label="Horas de sueño promedio"
            required
            value={values.horas_sueno}
            onChange={(v) => set("horas_sueno", v)}
            min={0}
            max={24}
            step={0.5}
          />
          <Pill
            label="Calidad del sueño"
            required
            options={CALIDAD}
            value={values.calidad_sueno}
            onChange={(v) => set("calidad_sueno", v)}
            followKey="calidad_sueno"
            comment={values.calidad_sueno_comentario}
            onComment={(v) => set("calidad_sueno_comentario", v)}
          />
          <Pill
            label="Nivel de estrés"
            required
            options={ESTRES}
            value={values.estres}
            onChange={(v) => set("estres", v)}
            followKey="estres"
            comment={values.estres_comentario}
            onComment={(v) => set("estres_comentario", v)}
          />
        </Section>
      ) : null}

      {/* --- PASO 6: Fotos --- */}
      {stepNum === 6 ? (
        <Section
          eyebrow="Fotos de control"
          title="Tres fotos: frente, perfil y espalda"
          sub="Se comprimen en tu dispositivo antes de enviarse. No se publican en ningún lado."
        >
          {(["frente", "perfil", "espalda"] as const).map((t) => (
            <PhotoInput
              key={t}
              tipo={t}
              state={fotos[t] ?? FOTO_VACIA}
              onChange={(file) => onPhoto(t, file)}
              accent={accent}
            />
          ))}
        </Section>
      ) : null}

      {/* Navegación */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-cream/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            disabled={stepIdx === 0 || submitting}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-muted disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Atrás
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: accent }}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              {submitting ? "Enviando…" : "Enviar reporte"}
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              disabled={!puedeAvanzar(stepNum, values, isFemale) || submitting}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              Continuar <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Gating mínimo por paso para habilitar "Continuar".
function puedeAvanzar(
  step: number,
  v: Record<string, string>,
  isFemale: boolean,
): boolean {
  switch (step) {
    case 1:
      return Boolean(v.tipo) && (!isFemale || Boolean(v.periodo));
    case 2:
      return Boolean(v.frecuencia_pesaje);
    case 3:
      return Boolean(v.cintura) && Boolean(v.cadera);
    case 4:
      return (
        Boolean(v.hambre) &&
        Boolean(v.relacion_comida) &&
        Boolean(v.energia) &&
        Boolean(v.motivacion) &&
        Boolean(v.precision_dieta) &&
        Boolean(v.horarios) &&
        Boolean(v.adaptacion) &&
        Boolean(v.digestivo) &&
        Boolean(v.agua)
      );
    case 5:
      return (
        Boolean(v.horas_sueno) &&
        Boolean(v.calidad_sueno) &&
        Boolean(v.estres)
      );
    default:
      return true;
  }
}

// Construye el objeto crudo (números convertidos) para la pre-validación zod.
function buildRaw(v: Record<string, string>) {
  const n = (k: string): number | null => {
    const raw = v[k];
    if (raw == null || raw === "") return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  };
  const s = (k: string): string | undefined => {
    const raw = v[k];
    return raw == null || raw === "" ? undefined : raw;
  };
  return {
    tipo: v.tipo,
    periodo: v.periodo ?? null,
    periodo_comentario: s("periodo_comentario"),
    peso_min: n("peso_min"),
    peso_max: n("peso_max"),
    frecuencia_pesaje: v.frecuencia_pesaje,
    peso_comentario: s("peso_comentario"),
    cintura: n("cintura"),
    cadera: n("cadera"),
    brazo_relajado: n("brazo_relajado"),
    brazo_contraido: n("brazo_contraido"),
    muslo: n("muslo"),
    hambre: v.hambre ?? null,
    hambre_detalle: s("hambre_detalle"),
    relacion_comida: v.relacion_comida ?? null,
    relacion_comida_comentario: s("relacion_comida_comentario"),
    energia: v.energia ?? null,
    energia_comentario: s("energia_comentario"),
    motivacion: v.motivacion ?? null,
    motivacion_comentario: s("motivacion_comentario"),
    precision_dieta: v.precision_dieta ?? null,
    precision_comentario: s("precision_comentario"),
    horarios: v.horarios ?? null,
    horarios_comentario: s("horarios_comentario"),
    digestivo: v.digestivo ?? null,
    digestivo_comentario: s("digestivo_comentario"),
    adaptacion: v.adaptacion ?? null,
    adaptacion_comentario: s("adaptacion_comentario"),
    agua: n("agua"),
    alimentos: s("alimentos"),
    extra: s("extra"),
    horas_sueno: n("horas_sueno"),
    calidad_sueno: v.calidad_sueno ?? null,
    calidad_sueno_comentario: s("calidad_sueno_comentario"),
    estres: v.estres ?? null,
    estres_comentario: s("estres_comentario"),
  };
}

// ---------- Sub-componentes ----------

function Section({
  eyebrow,
  title,
  sub,
  children,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
          {eyebrow}
        </p>
        <h1 className="mt-1 font-display-sans text-2xl font-semibold tracking-tight text-ink">
          {title}
        </h1>
        {sub ? (
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{sub}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Pill({
  label,
  required,
  options,
  value,
  onChange,
  followKey,
  comment,
  onComment,
  commentMax = 2000,
}: {
  label: string;
  required?: boolean;
  options: Opt[];
  value: string | undefined;
  onChange: (v: string) => void;
  followKey?: string;
  comment?: string;
  onComment?: (v: string) => void;
  commentMax?: number;
}) {
  const showFollow =
    followKey != null &&
    value != null &&
    (FOLLOWUP_NEGATIVAS[followKey] ?? []).includes(value);
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-ink">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              aria-pressed={active}
              className={
                "rounded-full border px-3.5 py-2 text-sm transition " +
                (active
                  ? "border-transparent bg-accent text-white"
                  : "border-[color:var(--border-strong)] bg-surface text-ink hover:border-foreground")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {showFollow && onComment ? (
        <TextArea
          className="mt-3"
          label="¿Quieres contarnos más? (opcional)"
          value={comment}
          onChange={onComment}
          max={commentMax}
        />
      ) : null}
    </div>
  );
}

function NumberField({
  label,
  required,
  value,
  onChange,
  min,
  max,
  step = 0.1,
}: {
  label: string;
  required?: boolean;
  value: string | undefined;
  onChange: (v: string) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </span>
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        max={max}
        step={step}
        className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-3 text-base text-ink focus:border-accent focus:outline-none"
      />
    </label>
  );
}

function SkippableNumber({
  label,
  field,
  values,
  set,
  min,
  max,
}: {
  label: string;
  field: string;
  values: Record<string, string>;
  set: (k: string, v: string) => void;
  min: number;
  max: number;
}) {
  const skipped = values[`${field}_skip`] === "1";
  return (
    <div className="rounded-lg border border-border bg-surface-soft p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">{label}</span>
        <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={skipped}
            onChange={(e) => {
              set(`${field}_skip`, e.target.checked ? "1" : "");
              if (e.target.checked) set(field, "");
            }}
          />
          No la tomé
        </label>
      </div>
      {!skipped ? (
        <input
          type="number"
          inputMode="decimal"
          value={values[field] ?? ""}
          onChange={(e) => set(field, e.target.value)}
          min={min}
          max={max}
          step={0.1}
          placeholder="cm"
          className="mt-2 w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2.5 text-base text-ink focus:border-accent focus:outline-none"
        />
      ) : null}
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  max,
  className,
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string) => void;
  max: number;
  className?: string;
}) {
  return (
    <label className={"block " + (className ?? "")}>
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <textarea
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
        maxLength={max}
        rows={3}
        className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
      />
    </label>
  );
}

function PhotoInput({
  tipo,
  state,
  onChange,
  accent,
}: {
  tipo: string;
  state: FotoState;
  onChange: (file: File | null) => void;
  accent: string;
}) {
  const labelMap: Record<string, string> = {
    frente: "Frente",
    perfil: "Perfil",
    espalda: "Espalda",
  };
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
      <span className="flex items-center gap-3">
        <span
          className="flex size-10 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: state.file ? accent : "#9CA3AF" }}
        >
          {state.file ? (
            <Check className="size-5" />
          ) : (
            <Camera className="size-5" />
          )}
        </span>
        <span>
          <span className="block text-sm font-medium text-ink">
            {labelMap[tipo] ?? tipo}
          </span>
          <span className="block text-xs text-ink-muted">
            {state.busy
              ? "Comprimiendo…"
              : state.file
                ? `Lista · ${state.sizeKb} KB`
                : "Toca para elegir foto"}
          </span>
        </span>
      </span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

function Confirmacion({ firstName, token }: { firstName: string; token: string }) {
  // Vuelve al portal (un nivel arriba de /reporte).
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-accent text-white">
        <Check className="size-8" />
      </div>
      <h1 className="mt-5 font-display-sans text-2xl font-semibold tracking-tight text-ink">
        ¡Reporte enviado, {firstName}!
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Tu nutricionista ya puede ver tu progreso de esta semana. Gracias por
        tomarte el tiempo.
      </p>
      <a
        href={`../`}
        className="mt-6 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-white"
      >
        Volver a mi portal
      </a>
      <span className="sr-only">{token}</span>
    </div>
  );
}
