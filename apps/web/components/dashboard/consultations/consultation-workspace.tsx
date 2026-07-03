"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CalendarClock,
  CreditCard,
  ClipboardList,
  Copy,
  Ruler,
  Salad,
  Video,
} from "lucide-react";

import { AnthropometryFields } from "@/components/dashboard/anthropometry-fields";
import { ArmarPlanMenu } from "@/components/dashboard/patients/armar-plan-menu";
import {
  BMI_BASED_METHOD_LABEL,
  calculateBmi,
  calculateBmiBasedBodyFat,
  type EstimatorSex,
} from "@/lib/anthropometry/estimators";
import {
  FirstConsultAnamnesis,
  type FirstAnamnesisDefaults,
} from "@/components/dashboard/consultations/first-consult-anamnesis";
import {
  FollowupAnamnesis,
  type PreviousAnamnesis,
} from "@/components/dashboard/consultations/followup-anamnesis";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/section-header";
import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { formatElapsed, useElapsed } from "@/lib/consultation/use-elapsed";
import { cn } from "@/lib/utils";

type Patient = {
  id: string;
  full_name: string;
  goal: string | null;
  gender: string | null;
  birth_date: string | null;
  height_cm: number | null;
  initial_weight_kg: number | null;
  allergies: string | null;
  medical_conditions: string | null;
};

type Plan = {
  id: string;
  title: string;
  total_calories: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
} | null;

type Measurement = {
  measured_at: string;
  weight_kg: number | null;
  waist_cm: number | null;
  body_fat_percent: number | null;
} | null;

const STEPS = [
  { key: "anamnesis", label: "Anamnesis", icon: ClipboardList },
  { key: "mediciones", label: "Mediciones", icon: Ruler },
  { key: "plan", label: "Plan", icon: Salad },
  { key: "pago", label: "Pago", icon: CreditCard },
  { key: "proxima_cita", label: "Próxima cita", icon: CalendarClock },
] as const;

const TYPE_LABEL: Record<string, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  domicilio: "Domicilio",
  cuestionario: "Cuestionario",
};

// Edad en años a partir de la fecha de nacimiento (para Jackson-Pollock).
function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate || birthDate.trim() === "") return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 && age < 130 ? age : null;
}

export function ConsultationWorkspace({
  consultation,
  patient,
  activePlan,
  lastMeasurement,
  paymentMethods,
  suggestedAmount,
  paypalLinked,
  initialStep,
  notesPanel,
  alertsBanner,
  anamnesisTemplatePicker,
  isFirstVisit,
  firstAnamnesisDefaults,
  previousAnamnesis,
  adherenceAlert,
  onboardingForPrefill,
  bodyFatMethod,
  actions,
  patientWhatsapp,
  patientIsAthlete = false,
  pricingConfigured = true,
}: {
  consultation: {
    id: string;
    type: string;
    status: string;
    started_at: string | null;
    anamnesis_text: string | null;
    steps_completed: Record<string, unknown>;
    /** Enlace de videollamada (Google Meet, Zoom…). Opcional. */
    video_link?: string | null;
  };
  patient: Patient;
  activePlan: Plan;
  lastMeasurement: Measurement;
  paymentMethods: string[];
  suggestedAmount: number | null;
  /** El nutri tiene una cuenta PayPal vinculada (cobro online disponible). */
  paypalLinked: boolean;
  initialStep: number;
  notesPanel?: React.ReactNode;
  alertsBanner?: React.ReactNode;
  anamnesisTemplatePicker?: React.ReactNode;
  isFirstVisit: boolean;
  firstAnamnesisDefaults: FirstAnamnesisDefaults;
  previousAnamnesis: PreviousAnamnesis | null;
  adherenceAlert: string | null;
  onboardingForPrefill: { id: string; date: string } | null;
  /** Método de % grasa del profesional (professionals.body_fat_method). */
  bodyFatMethod?: string | null;
  actions: {
    saveAnamnesis: (formData: FormData) => void;
    autosaveAnamnesis: (data: {
      anamnesis_text: string | null;
      reported_compliance: number | null;
      medication_changes: string | null;
      symptoms: string[];
    }) => Promise<{ savedAt: string }>;
    saveFirstAnamnesis: (formData: FormData) => void;
    autosaveFirstAnamnesis: (formData: FormData) => Promise<{ savedAt: string }>;
    prefillOnboarding: () => void;
    saveMeasurement: (formData: FormData) => void;
    autosaveMeasurement: (
      measurementId: string | null,
      data: Record<string, string>,
    ) => Promise<{ measurementId: string | null; savedAt: string }>;
    recordPayment: (formData: FormData) => void;
    createPayPalPayment: (
      amount: number,
      description: string,
    ) => Promise<
      { ok: true; approveUrl: string } | { ok: false; error: string }
    >;
    scheduleNext: (formData: FormData) => void;
    finalize: () => void;
    pause: () => void;
    discard: () => void;
    /** Genera el enlace de Meet para esta consulta (opcional). */
    generateMeet?: () => void;
  };
  /** WhatsApp del paciente en formato internacional sin '+', si está disponible. */
  patientWhatsapp?: string | null;
  /** El paciente está marcado como deportista (habilita el "Plan deportivo"). */
  patientIsAthlete?: boolean;
  /** El profesional configuró sus tarifas (si no, el monto no se autocompleta). */
  pricingConfigured?: boolean;
}) {
  const confirm = useConfirm();
  const [active, setActive] = useState(
    Math.min(Math.max(initialStep, 0), STEPS.length - 1),
  );
  // C4: al cambiar de paso, el contenido cambia de alto y el scroll quedaba al
  // fondo (p. ej. Paso 4 Pago → Paso 5 Próxima cita). Llevamos la vista al tope.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [active]);
  const elapsed = useElapsed(consultation.started_at);
  const [charged, setCharged] = useState<"yes" | "no" | "later">("yes");
  const [isFirst, setIsFirst] = useState(isFirstVisit);
  const [when, setWhen] = useState<"15" | "30" | "custom">("15");
  const [paymentAmount, setPaymentAmount] = useState<string>(
    suggestedAmount != null ? String(suggestedAmount) : "",
  );
  const [paypalPending, setPaypalPending] = useState(false);
  const [paypalError, setPaypalError] = useState<string | null>(null);
  // C6: salir de la consulta abre un diálogo (pausar / descartar / volver) en
  // vez de dejar la consulta "en curso" sin preguntar.
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [meetCopied, setMeetCopied] = useState(false);

  const videoLink = consultation.video_link ?? null;
  const isVirtual = consultation.type === "virtual";

  async function copyMeetLink() {
    if (!videoLink) return;
    try {
      await navigator.clipboard.writeText(videoLink);
      setMeetCopied(true);
      setTimeout(() => setMeetCopied(false), 2000);
    } catch {
      // Sin acceso al portapapeles: el botón "Abrir Meet" sigue disponible.
    }
  }

  const whatsappMeetUrl =
    videoLink && patientWhatsapp
      ? `https://wa.me/${patientWhatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
          `Hola ${patient.full_name.split(" ")[0] ?? ""}, este es el enlace para nuestra videoconsulta: ${videoLink}`,
        )}`
      : null;

  async function handlePayPalCharge() {
    setPaypalError(null);
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaypalError("Ingresa un monto válido mayor a 0.");
      return;
    }
    setPaypalPending(true);
    try {
      const result = await actions.createPayPalPayment(
        amount,
        `Consulta · ${patient.full_name}`,
      );
      if (result.ok) {
        window.open(result.approveUrl, "_blank", "noopener,noreferrer");
      } else {
        setPaypalError(result.error);
      }
    } catch {
      setPaypalError("No se pudo generar el cobro con PayPal.");
    } finally {
      setPaypalPending(false);
    }
  }

  // Auto-open del Meet: abre la videollamada en una pestaña nueva una sola vez
  // por consulta (guardado en sessionStorage), solo si la consulta está en
  // curso y tiene enlace. Seguro en SSR: corre dentro de useEffect (cliente).
  useEffect(() => {
    if (!isVirtual || !videoLink || consultation.status !== "in_progress") {
      return;
    }
    const key = `meet-opened:${consultation.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return; // sin sessionStorage, evitamos abrir en bucle.
    }
    window.open(videoLink, "_blank", "noopener,noreferrer");
  }, [isVirtual, videoLink, consultation.status, consultation.id]);

  const done = (key: string) =>
    Boolean((consultation.steps_completed ?? {})[key]);

  const PAYMENT_LABEL: Record<string, string> = {
    cash: "Efectivo",
    yape: "Yape",
    plin: "Plin",
    card: "Tarjeta",
    transfer: "Transferencia",
    prepaid: "Prepago",
  };

  // Progreso del stepper: hasta el paso activo o el último completado.
  const lastDoneIdx = STEPS.reduce(
    (acc, s, i) => (done(s.key) ? i : acc),
    -1,
  );
  const stepperProgressPct =
    STEPS.length > 1
      ? (Math.max(active, lastDoneIdx) / (STEPS.length - 1)) * 100
      : 0;

  return (
    <div className="min-h-screen bg-cream">
      {/* Topbar sticky — anidada bajo el header global del dashboard (h-16). */}
      <div className="sticky top-16 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowExitDialog(true)}
              className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Salir
            </button>
            <span className="h-4 w-px bg-border" />
            <span className="font-display-sans text-base font-semibold text-ink">
              {patient.full_name}
            </span>
            <Badge variant="accent" size="sm">
              {TYPE_LABEL[consultation.type] ?? consultation.type}
            </Badge>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Reloj: completo en sm+, compacto en móvil */}
            <span className="hidden items-center gap-1.5 font-mono text-xs text-ink-muted sm:flex">
              <span className="size-1.5 animate-kc-pulse rounded-full bg-accent" />
              En curso · {formatElapsed(elapsed)}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-xs text-ink-muted sm:hidden">
              <span className="size-1.5 animate-kc-pulse rounded-full bg-accent" />
              {formatElapsed(elapsed)}
            </span>
            <form action={actions.pause}>
              <Button type="submit" variant="ghost" size="sm">
                Guardar y pausar
              </Button>
            </form>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={async () => {
                const pendientes = STEPS.filter((s) => !done(s.key)).map(
                  (s) => s.label,
                );
                const ok = await confirm({
                  title: "¿Finalizar la consulta?",
                  description:
                    pendientes.length > 0
                      ? `Esta acción la cierra. Quedan pasos sin completar: ${pendientes.join(", ")}.`
                      : "Esta acción la cierra y la marca como completada.",
                  confirmLabel: "Finalizar",
                  cancelLabel: "Seguir en la consulta",
                  variant: "warning",
                });
                if (ok) {
                  // Fix bug 26jun: forzar flush de autosaves pendientes antes
                  // de finalizar. Si el profe estaba escribiendo notas y el
                  // debounce del autosave aún no disparó, los cambios se
                  // perderían. Al hacer blur del input activo, los handlers
                  // onBlur de textareas con autosave deberían persistir, y
                  // damos 700ms al debounce para que dispare cualquier save
                  // pendiente antes de cerrar la consulta.
                  if (
                    typeof document !== "undefined" &&
                    document.activeElement instanceof HTMLElement
                  ) {
                    document.activeElement.blur();
                  }
                  await new Promise((r) => setTimeout(r, 700));
                  actions.finalize();
                }
              }}
            >
              Finalizar consulta →
            </Button>
          </div>
        </div>
      </div>

      {/* C6 · Diálogo al salir de una consulta en curso */}
      {showExitDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowExitDialog(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-extrabold leading-tight text-ink">
              ¿Qué quieres hacer con esta consulta en curso?
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Guárdala para retomarla luego, o descártala si no la vas a usar.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <form action={actions.pause}>
                <Button type="submit" variant="primary" className="w-full">
                  Guardar y pausar
                </Button>
              </form>
              <form action={actions.discard}>
                <Button
                  type="submit"
                  variant="ghost"
                  className="w-full text-destructive hover:bg-destructive/10"
                >
                  Descartar consulta
                </Button>
              </form>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setShowExitDialog(false)}
              >
                Volver a la consulta
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div>
          {/* Videollamada — solo consultas virtuales */}
          {isVirtual ? (
            <div className="mb-6 rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-9 items-center justify-center rounded-lg bg-accent-glow text-accent">
                    <Video className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">Videollamada</p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      {videoLink
                        ? "Enlace de Meet listo"
                        : "Sin enlace generado"}
                    </p>
                  </div>
                </div>

                {videoLink ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={videoLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "primary", size: "sm" }),
                      )}
                    >
                      <Video className="size-4" aria-hidden="true" />
                      Abrir Meet
                    </a>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={copyMeetLink}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                      {meetCopied ? "Copiado" : "Copiar link"}
                    </Button>
                    {whatsappMeetUrl ? (
                      <a
                        href={whatsappMeetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "sm" }),
                        )}
                      >
                        Enviar por WhatsApp
                      </a>
                    ) : null}
                  </div>
                ) : actions.generateMeet ? (
                  <form action={actions.generateMeet}>
                    <Button type="submit" variant="secondary" size="sm">
                      <Video className="size-4" aria-hidden="true" />
                      Generar enlace de Meet
                    </Button>
                  </form>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Stepper con línea conectora de progreso */}
          <div className="relative mb-6">
            {/* Track de fondo (solo desktop; en móvil las pills envuelven) */}
            <div
              className="absolute inset-x-0 top-1/2 hidden h-px -translate-y-1/2 bg-border sm:block"
              aria-hidden="true"
            >
              <div
                className="h-full bg-accent transition-[width] duration-300"
                style={{ width: `${stepperProgressPct}%` }}
              />
            </div>
            <div className="relative flex flex-wrap gap-2">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const isDone = done(s.key);
                const isActive = active === i;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setActive(i)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "border-accent bg-accent-glow text-accent"
                        : isDone
                          ? "border-accent/40 bg-cream text-accent"
                          : "border-border bg-cream text-ink-muted hover:border-ink-faint",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex size-5 items-center justify-center rounded-full text-[11px]",
                        isDone ? "bg-accent text-white" : "bg-surface-soft",
                      )}
                    >
                      {isDone ? <Check className="size-3" /> : i + 1}
                    </span>
                    <Icon className="size-4" aria-hidden="true" />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Alertas contextuales priorizadas */}
          {alertsBanner}

          {/* Paso 1 — Anamnesis diferencial (primera vs control) */}
          {active === 0 ? (
            <>
              {anamnesisTemplatePicker}
              {isFirst ? (
              <FirstConsultAnamnesis
                patientName={patient.full_name.split(" ")[0] ?? patient.full_name}
                saveAction={actions.saveFirstAnamnesis}
                autosaveAction={actions.autosaveFirstAnamnesis}
                prefillAction={
                  onboardingForPrefill ? actions.prefillOnboarding : undefined
                }
                onboardingDate={onboardingForPrefill?.date ?? null}
                defaults={firstAnamnesisDefaults}
                headerRight={
                  <FirstVisitToggle value={isFirst} onChange={setIsFirst} />
                }
                onSkip={() => setActive(1)}
              />
            ) : (
              <FollowupAnamnesis
                patientName={
                  patient.full_name.split(" ")[0] ?? patient.full_name
                }
                defaultAnamnesis={consultation.anamnesis_text ?? ""}
                saveAction={actions.saveAnamnesis}
                autosaveAction={actions.autosaveAnamnesis}
                previousAnamnesis={previousAnamnesis}
                adherenceAlert={adherenceAlert}
                adherenceReportHref={`/dashboard/patients/${patient.id}`}
                headerRight={
                  <FirstVisitToggle value={isFirst} onChange={setIsFirst} />
                }
              />
              )}
            </>
          ) : null}

          {/* Paso 2 — Mediciones (autoguardado universal, fix bug Madeleine) */}
          {active === 1 ? (
            <MeasurementsStep
              patient={patient}
              isVirtual={isVirtual}
              bodyFatMethod={bodyFatMethod}
              lastMeasurement={lastMeasurement}
              autosaveMeasurement={actions.autosaveMeasurement}
              onContinue={() => setActive(2)}
            />
          ) : null}

          {/* Paso 3 — Plan */}
          {active === 2 ? (
            <StepCard title="Plan" subtitle="Plan vigente del paciente">
              {activePlan ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-surface-soft p-5">
                    <p className="kc-eyebrow mb-1">Plan activo</p>
                    <Link
                      href={`/dashboard/patients/${patient.id}/plans/${activePlan.id}`}
                      className="font-display-sans text-lg font-semibold text-ink underline-offset-2 hover:underline"
                    >
                      {activePlan.title}
                    </Link>
                    <p className="mt-1 font-mono text-xs text-ink-muted">
                      {activePlan.total_calories ?? 0} kcal · P{" "}
                      {activePlan.target_protein_g ?? "—"}g · C{" "}
                      {activePlan.target_carbs_g ?? "—"}g · G{" "}
                      {activePlan.target_fat_g ?? "—"}g
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/patients/${patient.id}/plans/${activePlan.id}/edit`}
                      className={cn(
                        buttonVariants({ variant: "secondary", size: "sm" }),
                      )}
                    >
                      Ajustar plan actual
                    </Link>
                    <span className="text-sm text-ink-muted">o</span>
                    <ArmarPlanMenu
                      patientId={patient.id}
                      patientIsAthlete={patientIsAthlete}
                    />
                    <span className="text-xs text-ink-faint">
                      crear nuevo plan para reemplazo
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-ink-muted">
                    El paciente no tiene plan activo.
                  </p>
                  <ArmarPlanMenu
                    patientId={patient.id}
                    patientIsAthlete={patientIsAthlete}
                  />
                </div>
              )}
              <div className="mt-5 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActive(3)}
                >
                  Continuar →
                </Button>
              </div>
            </StepCard>
          ) : null}

          {/* Paso 4 — Pago */}
          {active === 3 ? (
            <StepCard title="Pago" subtitle="Control interno de finanzas">
              <form action={actions.recordPayment} className="space-y-5">
                <div>
                  <label className="kc-eyebrow mb-2 block">¿Cobraste?</label>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["yes", "Sí"],
                        ["no", "No (bono prepago)"],
                        ["later", "Sí, pero después"],
                      ] as const
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCharged(val)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-sm transition-colors",
                          charged === val
                            ? "border-accent bg-accent-glow text-accent"
                            : "border-border text-ink-muted hover:border-ink-faint",
                        )}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <input type="hidden" name="charged" value={charged} />
                </div>

                {charged !== "no" ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="kc-eyebrow mb-1.5 block">
                        Monto (S/)
                      </label>
                      <Input
                        name="amount"
                        type="number"
                        step="0.5"
                        min="0"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        placeholder={pricingConfigured ? "80" : "Ingresa el monto"}
                      />
                      {!pricingConfigured ? (
                        <p className="mt-1 text-[11px] text-ink-faint">
                          Configura tus tarifas en Ajustes para autocompletar el
                          monto.
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label className="kc-eyebrow mb-1.5 block">Método</label>
                      <Select name="method" defaultValue={paymentMethods[0]}>
                        {paymentMethods.map((m) => (
                          <option key={m} value={m}>
                            {PAYMENT_LABEL[m] ?? m}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                ) : null}

                {/* Cobro online con PayPal — solo si el nutri lo tiene vinculado */}
                {charged !== "no" ? (
                  <div className="rounded-xl border border-border bg-surface-soft p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">
                          Cobrar online con PayPal
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {paypalLinked
                            ? "Genera un link de pago. El cobro se confirma solo cuando el paciente paga."
                            : "Vincula PayPal en Configuración → Apps vinculadas para habilitar el cobro online."}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!paypalLinked || paypalPending}
                        onClick={handlePayPalCharge}
                      >
                        {paypalPending ? "Generando…" : "Cobrar con PayPal"}
                      </Button>
                    </div>
                    {paypalError ? (
                      <p className="mt-2 text-xs text-destructive">{paypalError}</p>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <label className="kc-eyebrow mb-1.5 block">
                    Notas internas (opcional)
                  </label>
                  <Textarea name="payment_notes" rows={2} />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="sm">
                    Registrar y continuar →
                  </Button>
                </div>
              </form>
            </StepCard>
          ) : null}

          {/* Paso 5 — Próxima cita */}
          {active === 4 ? (
            <StepCard
              title="Próxima cita"
              subtitle="Agenda el siguiente control"
            >
              <form action={actions.scheduleNext} className="space-y-5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      ["15", "+15 días", "mismo horario"],
                      ["30", "+30 días", "mismo horario"],
                      ["custom", "Elegir fecha", "y hora"],
                    ] as const
                  ).map(([val, big, small]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setWhen(val)}
                      className={cn(
                        "rounded-xl border p-4 text-left transition-colors",
                        when === val
                          ? "border-accent bg-accent-glow"
                          : "border-border hover:border-ink-faint",
                      )}
                    >
                      <p className="font-display-sans text-lg font-semibold text-ink">
                        {big}
                      </p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                        {small}
                      </p>
                    </button>
                  ))}
                </div>
                <input type="hidden" name="when" value={when} />

                {when === "custom" ? (
                  <div>
                    <label className="kc-eyebrow mb-1.5 block">
                      Fecha y hora
                    </label>
                    <Input name="custom_datetime" type="datetime-local" />
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="sm">
                    Crear cita y enviar recordatorio
                  </Button>
                </div>
              </form>
            </StepCard>
          ) : null}
        </div>

        {/* Sidebar contexto */}
        <aside className="space-y-4 lg:sticky lg:top-[136px] lg:self-start lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pb-2">

          <SideCard title="Contexto">
            <SideRow label="Objetivo" value={goalLabel(patient.goal)} />
            <SideRow
              label="Edad · sexo"
              value={`${ageOf(patient.birth_date)} · ${genderLabel(patient.gender)}`}
            />
            <SideRow
              label="Altura"
              value={patient.height_cm ? `${patient.height_cm} cm` : "—"}
            />
          </SideCard>

          <SideCard title="Medición anterior">
            {lastMeasurement ? (
              <>
                <SideRow
                  label="Peso"
                  value={
                    lastMeasurement.weight_kg
                      ? `${Number(lastMeasurement.weight_kg).toFixed(1)} kg`
                      : "—"
                  }
                />
                <SideRow
                  label="Cintura"
                  value={
                    lastMeasurement.waist_cm
                      ? `${lastMeasurement.waist_cm} cm`
                      : "—"
                  }
                />
              </>
            ) : (
              <p className="text-sm text-ink-muted">Sin mediciones previas.</p>
            )}
          </SideCard>

          {activePlan ? (
            <SideCard title="Plan vigente">
              <p className="text-sm font-medium text-ink">{activePlan.title}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-muted">
                {activePlan.total_calories ?? 0} kcal
              </p>
            </SideCard>
          ) : null}

          {patient.allergies || patient.medical_conditions ? (
            <SideCard title="Banderas clínicas">
              {patient.allergies ? (
                <SideRow label="Alergias" value={patient.allergies} />
              ) : null}
              {patient.medical_conditions ? (
                <SideRow
                  label="Condiciones"
                  value={patient.medical_conditions}
                />
              ) : null}
            </SideCard>
          ) : null}

          {/* Notas flotantes de la consulta (3 tabs) */}
          {notesPanel}
        </aside>
      </div>
    </div>
  );
}

function FirstVisitToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-soft px-2.5 py-1.5">
      <span className="font-mono text-[10px] text-ink-muted">
        ¿Primera consulta?
      </span>
      <button
        type="button"
        onClick={() => onChange(true)}
        className={cn(
          "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
          value ? "bg-accent text-white" : "text-ink-faint hover:text-ink",
        )}
      >
        Sí
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={cn(
          "rounded-md px-2 py-1 text-xs transition-colors",
          !value ? "bg-accent text-white" : "text-ink-faint hover:text-ink",
        )}
      >
        No
      </button>
    </div>
  );
}

// ───────────── Paso 2 · campos calculados (% grasa / masa muscular) ─────────────

// Clasificación OMS del IMC (bug #2). Bandas estándar adultos.
function classifyBmi(bmi: number | null): {
  label: string;
  tone: "info" | "ok" | "warn" | "danger";
} | null {
  if (bmi == null) return null;
  if (bmi < 18.5) return { label: "Bajo peso", tone: "info" };
  if (bmi < 25) return { label: "Normal", tone: "ok" };
  if (bmi < 30) return { label: "Sobrepeso", tone: "warn" };
  return { label: "Obesidad", tone: "danger" };
}

type FatMethodChoice = "manual" | "deurenberg" | "cun_bae";

const FAT_METHOD_OPTIONS: Array<{ value: FatMethodChoice; label: string }> = [
  { value: "manual", label: "Manual" },
  { value: "deurenberg", label: BMI_BASED_METHOD_LABEL.deurenberg },
  { value: "cun_bae", label: BMI_BASED_METHOD_LABEL.cun_bae },
];

/**
 * Campos de peso + % grasa + masa muscular del paso "Mediciones".
 *
 * - % grasa: selector de método. "Manual" deja un input editable; las fórmulas
 *   (Deurenberg / CUN-BAE) calculan en vivo desde peso + talla + edad + sexo y
 *   muestran un campo de solo lectura. El valor SIEMPRE viaja en el form como
 *   name="body_fat_percent" para no romper saveConsultationMeasurement.
 * - Masa muscular: no hay fórmula con fundamento (Lee) en el repo; se mantiene
 *   como input manual con un label aclaratorio. Viaja como name="muscle_mass_kg".
 */
function MeasurementCalcFields({
  gender,
  heightCm,
  ageYears,
  lastWeight,
  lastBodyFat,
}: {
  gender: string | null;
  heightCm: number | null;
  ageYears: number | null;
  lastWeight: number | null;
  lastBodyFat: number | null;
}) {
  // C1: prefill con la ÚLTIMA medición registrada (no la inicial). El nutri
  // ajusta el valor si cambió. Si el paciente no tiene mediciones, queda vacío.
  const [weight, setWeight] = useState<string>(
    lastWeight != null ? String(lastWeight) : "",
  );
  // Altura editable en la consulta (bug #1). Prellena con la talla de la ficha.
  const [height, setHeight] = useState<string>(
    heightCm != null ? String(heightCm) : "",
  );
  const [method, setMethod] = useState<FatMethodChoice>("manual");
  const [manualFat, setManualFat] = useState<string>(
    lastBodyFat != null ? String(lastBodyFat) : "",
  );

  const sex: EstimatorSex | null =
    gender === "male" ? "male" : gender === "female" ? "female" : null;

  // Peso para el cálculo: el de esta medición si se ingresó; si no, el último.
  const weightNum = (() => {
    const n = Number(weight);
    if (Number.isFinite(n) && n > 0) return n;
    return lastWeight != null && lastWeight > 0 ? lastWeight : null;
  })();

  // Altura efectiva: la ingresada en esta medición o la de la ficha.
  const heightNum = (() => {
    const n = Number(height);
    if (Number.isFinite(n) && n > 0) return n;
    return heightCm != null && heightCm > 0 ? heightCm : null;
  })();

  const bmi = calculateBmi(weightNum, heightNum);
  const bmiClass = classifyBmi(bmi);

  const computedFat =
    method === "manual"
      ? null
      : calculateBmiBasedBodyFat(method, {
          weightKg: weightNum,
          heightCm: heightNum,
          ageYears,
          sex,
        });

  const isFormula = method !== "manual";
  // Valor que viaja en el form: el manual editado, o el calculado por fórmula.
  const fatValue = isFormula
    ? computedFat != null
      ? String(computedFat)
      : ""
    : manualFat;

  const formulaMissing =
    isFormula &&
    computedFat == null &&
    (weightNum == null || heightNum == null || ageYears == null || sex == null);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="kc-eyebrow mb-1.5 block">Peso (kg)</label>
          <Input
            name="weight_kg"
            type="number"
            step="0.1"
            min="0"
            placeholder="Ej. 72.5"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <div>
          <label className="kc-eyebrow mb-1.5 block">Altura (cm)</label>
          <Input
            name="height_cm"
            type="number"
            step="0.1"
            min="0"
            max="260"
            placeholder="170"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
          {bmi != null ? (
            <div className="mt-1.5 flex items-center gap-2">
              <span className="font-mono text-[11px] text-ink-muted">
                IMC{" "}
                <span className="font-semibold text-ink">{bmi.toFixed(1)}</span>
              </span>
              {bmiClass ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[9px] font-medium",
                    bmiClass.tone === "info" && "bg-sky-500/15 text-sky-700",
                    bmiClass.tone === "ok" &&
                      "bg-accent-glow text-accent",
                    bmiClass.tone === "warn" &&
                      "bg-amber-500/15 text-amber-700",
                    bmiClass.tone === "danger" &&
                      "bg-destructive/15 text-destructive",
                  )}
                >
                  {bmiClass.label}
                </span>
              ) : null}
            </div>
          ) : (
            <p className="mt-1.5 font-mono text-[10px] text-ink-faint">
              Carga peso y altura para ver el IMC.
            </p>
          )}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="kc-eyebrow block">% Grasa</label>
            <Select
              value={method}
              onChange={(e) => setMethod(e.target.value as FatMethodChoice)}
              className="h-7 w-auto px-2 py-0 text-xs"
              aria-label="Método de % grasa"
            >
              {FAT_METHOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <Input
            name="body_fat_percent"
            type="number"
            step="0.1"
            min="0"
            max="80"
            value={fatValue}
            readOnly={isFormula}
            onChange={(e) => {
              // En modo fórmula el input es read-only; la escritura programática
              // del botón "Usar en % Grasa corporal" (AnthropometryFields) solo
              // tiene sentido en modo Manual, donde sí sincronizamos el estado.
              if (!isFormula) setManualFat(e.target.value);
            }}
            className={cn(isFormula && "bg-surface-soft text-ink-muted")}
            placeholder={isFormula ? "" : "—"}
          />
          {isFormula ? (
            <p className="mt-1 text-[11px] text-ink-muted">
              {formulaMissing
                ? "Faltan datos (peso, talla, edad o sexo) para calcular."
                : `Calculado por ${
                    BMI_BASED_METHOD_LABEL[method]
                  }${bmi != null ? ` · IMC ${bmi.toFixed(1)}` : ""}`}
            </p>
          ) : null}
        </div>
        <div>
          <label className="kc-eyebrow mb-1.5 block">
            Masa muscular (kg)
          </label>
          <Input
            name="muscle_mass_kg"
            type="number"
            step="0.1"
            min="0"
            placeholder="o calculado de bioimpedancia"
          />
        </div>
      </div>
    </div>
  );
}

function StepCard({
  title,
  subtitle,
  children,
  headerRight,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  /** Slot a la derecha del encabezado (p. ej. el indicador de autoguardado). */
  headerRight?: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <SectionHeader eyebrow={subtitle} title={title} />
        {headerRight ? <div className="shrink-0 pt-1">{headerRight}</div> : null}
      </div>
      {children}
    </div>
  );
}

// ───────────── Paso 2 · Mediciones con autoguardado universal ─────────────

// Reemplaza el viejo form con submit ("Guardar y continuar") por autoguardado
// debounced: serializa el form completo a un objeto en cada cambio y lo persiste
// vía `autosaveMeasurement`. La primera escritura inserta la medición; las
// siguientes actualizan la misma fila (el id viaja en `measurementIdRef`). Al
// desmontar el paso, useAutosave hace flush de cualquier cambio pendiente.
function MeasurementsStep({
  patient,
  isVirtual,
  bodyFatMethod,
  lastMeasurement,
  autosaveMeasurement,
  onContinue,
}: {
  patient: Patient;
  isVirtual: boolean;
  bodyFatMethod?: string | null;
  lastMeasurement: Measurement;
  autosaveMeasurement: (
    measurementId: string | null,
    data: Record<string, string>,
  ) => Promise<{ measurementId: string | null; savedAt: string }>;
  onContinue: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const measurementIdRef = useRef<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  const serialize = useCallback(() => {
    const el = formRef.current;
    if (!el) return;
    const fd = new FormData(el);
    const obj: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v === "string" && v.trim() !== "") obj[k] = v;
    }
    setValues(obj);
  }, []);

  const { state, lastSavedAt, flush } = useAutosave({
    value: values,
    debounceMs: 800,
    onSave: async (data) => {
      // No persiste un form vacío (evita crear filas sin datos al solo entrar).
      if (Object.keys(data).length === 0) return;
      const res = await autosaveMeasurement(measurementIdRef.current, data);
      measurementIdRef.current = res.measurementId;
    },
  });

  return (
    <StepCard
      title="Mediciones"
      subtitle="Antropometría de esta consulta"
      headerRight={
        <AutosaveIndicator
          state={state}
          lastSavedAt={lastSavedAt}
          onRetry={() => void flush()}
        />
      }
    >
      <form ref={formRef} onChange={serialize} className="space-y-4">
        <MeasurementCalcFields
          gender={patient.gender}
          heightCm={patient.height_cm}
          ageYears={ageFromBirthDate(patient.birth_date)}
          lastWeight={lastMeasurement?.weight_kg ?? null}
          lastBodyFat={lastMeasurement?.body_fat_percent ?? null}
        />
        <AnthropometryFields
          gender={patient.gender}
          heightCm={patient.height_cm}
          weightKg={lastMeasurement?.weight_kg ?? patient.initial_weight_kg}
          bodyFatMethod={bodyFatMethod}
          ageYears={ageFromBirthDate(patient.birth_date)}
          isVirtual={isVirtual}
        />
        <div className="flex justify-end">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              void flush();
              onContinue();
            }}
          >
            Continuar →
          </Button>
        </div>
      </form>
    </StepCard>
  );
}

function SideCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-panel bg-surface-soft p-4">
      <p className="kc-eyebrow mb-3 border-b border-border/60 pb-2">{title}</p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function SideRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}

function ageOf(birth: string | null): string {
  if (!birth) return "—";
  const b = new Date(birth);
  if (Number.isNaN(b.getTime())) return "—";
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return `${age} años`;
}

function genderLabel(g: string | null): string {
  if (!g) return "—";
  return { female: "F", male: "M", other: "Otro" }[g] ?? g;
}

function goalLabel(g: string | null): string {
  if (!g) return "—";
  return (
    {
      lose_weight: "Bajar de peso",
      gain_muscle: "Ganar músculo",
      maintain: "Mantener",
      health: "Salud",
      sports: "Deporte",
    }[g] ?? g
  );
}
