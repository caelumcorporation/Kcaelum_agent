"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Check,
  Copy,
  Download,
  Laptop,
  Loader2,
  ShieldCheck,
  ShieldOff,
  X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type Factor = { id: string; status: string; friendly_name?: string | null };

type EnrollData = { id: string; svg: string; secret: string };

// Pasos visuales del enrolamiento 2FA (mockup bloque H · 32).
type Step = 1 | 2 | 3;

export function SecurityPanel() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [factors, setFactors] = useState<Factor[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estado del modal de enrolamiento.
  const [step, setStep] = useState<Step | null>(null);
  const [enroll, setEnroll] = useState<EnrollData | null>(null);
  const [code, setCode] = useState<string[]>(["", "", "", "", "", ""]);

  async function refresh() {
    setLoading(true);
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as Factor[]);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verified = factors.filter((f) => f.status === "verified");
  const active = verified.length > 0;
  const otp = code.join("");

  function closeModal() {
    // Si quedó un factor sin verificar a medias, lo limpiamos en background.
    if (enroll && step !== 3) {
      void supabase.auth.mfa.unenroll({ factorId: enroll.id });
    }
    setStep(null);
    setEnroll(null);
    setCode(["", "", "", "", "", ""]);
    setError(null);
  }

  async function startEnroll() {
    setError(null);
    setBusy(true);
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
    });
    setBusy(false);
    if (enrollError || !data) {
      setError(enrollError?.message ?? "No se pudo iniciar el 2FA.");
      return;
    }
    setEnroll({ id: data.id, svg: data.totp.qr_code, secret: data.totp.secret });
    setStep(1);
  }

  async function verify() {
    if (!enroll) return;
    setBusy(true);
    setError(null);
    const challenge = await supabase.auth.mfa.challenge({ factorId: enroll.id });
    if (challenge.error || !challenge.data) {
      setBusy(false);
      setError(challenge.error?.message ?? "Error al verificar.");
      return;
    }
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId: enroll.id,
      challengeId: challenge.data.id,
      code: otp,
    });
    setBusy(false);
    if (verifyError) {
      setError("Código incorrecto. Intenta de nuevo.");
      return;
    }
    // Verificado: pasamos al paso 3 (backup codes) sin cerrar.
    setStep(3);
    await refresh();
  }

  async function disable(factorId: string) {
    setBusy(true);
    await supabase.auth.mfa.unenroll({ factorId });
    setBusy(false);
    await refresh();
  }

  async function signOutAll() {
    await supabase.auth.signOut({ scope: "global" });
    router.push("/login");
  }

  function setDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    setCode((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 5) {
      const nextEl = document.getElementById(`otp-${index + 1}`);
      nextEl?.focus();
    }
  }

  function onOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      const prevEl = document.getElementById(`otp-${index - 1}`);
      prevEl?.focus();
    }
  }

  function onOtpPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) next[i] = pasted[i] ?? "";
    setCode(next);
    const focusIndex = Math.min(pasted.length, 5);
    document.getElementById(`otp-${focusIndex}`)?.focus();
  }

  return (
    <div className="space-y-6">
      {/* 2FA */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="mb-3 flex items-center gap-2">
          {active ? (
            <ShieldCheck className="size-5 text-accent" />
          ) : (
            <ShieldOff className="size-5 text-ink-muted" />
          )}
          <h2 className="kc-eyebrow">Autenticación de dos factores (2FA)</h2>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" /> Cargando…
          </p>
        ) : active ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">
              El 2FA está <strong className="text-accent">activo</strong>. Se te
              pedirá un código de tu app de autenticación al iniciar sesión.
            </p>
            {verified.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={busy}
                onClick={() => disable(f.id)}
                className="rounded-lg border border-[#B3261E]/40 bg-surface px-3 py-2 text-sm font-medium text-[#B3261E] hover:bg-[#B3261E]/10 disabled:opacity-50"
              >
                Desactivar 2FA
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">
              Agrega una capa extra de seguridad con un código temporal (TOTP).
              Te guiamos en 3 pasos: escanear el QR, verificar el código y
              guardar tus códigos de respaldo.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={startEnroll}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Activar 2FA
            </button>
          </div>
        )}

        {error && !step ? (
          <p className="mt-3 text-sm text-[#B3261E]">{error}</p>
        ) : null}
      </section>

      {/* Sesiones activas */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="kc-eyebrow mb-3">Sesiones activas</h2>

        {/* Sesión actual (lo único que Supabase expone client-side sin backend). */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface-soft">
          <div className="flex items-center gap-4 px-5 py-4">
            <span className="grid size-9 flex-none place-items-center rounded-lg bg-accent-glow text-accent">
              <Laptop className="size-4" />
            </span>
            <div className="flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                Este navegador
                <span className="rounded-full bg-accent-glow px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#1F4E3D]">
                  Este dispositivo
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-ink-faint">
                Sesión activa ahora
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-sm text-ink-muted">
          Si crees que alguien más tiene acceso a tu cuenta, cierra la sesión en
          todos los dispositivos. Tendrás que volver a iniciar sesión.
        </p>
        <div className="mt-3 text-right">
          <button
            type="button"
            onClick={signOutAll}
            className="rounded-lg border border-[#B3261E] bg-[#B3261E]/[0.04] px-4 py-2 text-sm font-medium text-[#B3261E] hover:bg-[#B3261E]/10"
          >
            Cerrar todas las demás sesiones
          </button>
        </div>
        <p className="mt-2 font-mono text-[10px] text-ink-faint">
          La tabla completa por dispositivo (navegador · IP · ubicación) requiere
          un registro de sesiones propio en el backend — diferido (Supabase no
          expone la lista de sesiones por dispositivo sin ese trabajo).
        </p>
      </section>

      {/* Modal de enrolamiento 2FA en 3 pasos */}
      {step && enroll ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
            {/* Cabecera + barra de progreso */}
            <div className="px-7 pb-0 pt-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex flex-1 gap-1.5 pr-3">
                  {[1, 2, 3].map((s) => (
                    <span
                      key={s}
                      className="h-[5px] flex-1 rounded-full"
                      style={{ background: step >= s ? "#1F4E3D" : "#E5DECE" }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-ink-faint hover:text-ink"
                  aria-label="Cerrar"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                Verificación en dos pasos · {step} de 3
              </div>
              <h3 className="mt-1.5 font-display text-2xl font-extrabold leading-none tracking-tight text-ink">
                {step === 1
                  ? "Escanea el código"
                  : step === 2
                    ? "Ingresa el código de 6 dígitos"
                    : "2FA activado"}
              </h3>
            </div>

            {/* Paso 1 · QR */}
            {step === 1 ? (
              <>
                <div className="flex items-center gap-5 px-7 py-5">
                  <Image
                    src={enroll.svg}
                    alt="Código QR para configurar 2FA"
                    width={128}
                    height={128}
                    unoptimized
                    className="flex-none rounded-[10px] border border-border bg-white p-2"
                  />
                  <div>
                    <p className="mb-3 text-[13.5px] leading-relaxed text-ink-muted">
                      Ábrelo en Google Authenticator o Authy.
                    </p>
                    <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                      o ingresa la clave
                    </div>
                    <div className="break-all rounded-md border border-border bg-surface-soft px-2.5 py-2 font-mono text-xs tracking-wide text-ink">
                      {enroll.secret}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 border-t border-border bg-surface-soft px-7 py-3.5">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-foreground"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep(2);
                    }}
                    className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                  >
                    Ya lo escaneé →
                  </button>
                </div>
              </>
            ) : null}

            {/* Paso 2 · OTP */}
            {step === 2 ? (
              <>
                <div className="px-7 py-6">
                  <div className="flex justify-center gap-2.5">
                    {code.map((digit, i) => (
                      <input
                        // eslint-disable-next-line react/no-array-index-key
                        key={i}
                        id={`otp-${i}`}
                        value={digit}
                        onChange={(e) => setDigit(i, e.target.value)}
                        onKeyDown={(e) => onOtpKeyDown(i, e)}
                        onPaste={onOtpPaste}
                        inputMode="numeric"
                        maxLength={1}
                        autoComplete="one-time-code"
                        // eslint-disable-next-line jsx-a11y/no-autofocus
                        autoFocus={i === 0}
                        aria-label={`Dígito ${i + 1}`}
                        className="size-[46px] rounded-[9px] border-[1.5px] text-center font-mono text-2xl text-ink focus:outline-none"
                        style={{
                          borderColor: digit ? "#1F4E3D" : "#D8CFB8",
                          height: 56,
                        }}
                      />
                    ))}
                  </div>
                  <p className="mt-4 text-center font-mono text-[11px] text-ink-faint">
                    El código cambia cada 30 segundos
                  </p>
                  {error ? (
                    <p className="mt-3 text-center text-sm text-[#B3261E]">
                      {error}
                    </p>
                  ) : null}
                </div>
                <div className="flex justify-end gap-2.5 border-t border-border bg-surface-soft px-7 py-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep(1);
                    }}
                    className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-foreground"
                  >
                    Atrás
                  </button>
                  <button
                    type="button"
                    disabled={busy || otp.length < 6}
                    onClick={verify}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                    Verificar →
                  </button>
                </div>
              </>
            ) : null}

            {/* Paso 3 · Códigos de respaldo */}
            {step === 3 ? <BackupCodesStep onFinish={closeModal} /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// Paso 3 · códigos de respaldo. NOTA: la API de Supabase MFA (TOTP) no genera
// recovery codes; mantenerlos exigiría una tabla + RPC propias. Para no romper
// el flujo 2FA (que YA queda activo tras el paso 2), mostramos la UI del grid
// 2×3 con un estado claro de "diferido" y deshabilitamos copiar/descargar.
function BackupCodesStep({ onFinish }: { onFinish: () => void }) {
  // Placeholders visuales: NO son códigos reales (Supabase no los emite aún).
  const placeholders = ["————", "————", "————", "————", "————", "————"];

  return (
    <>
      <div className="px-7 pb-2 pt-3">
        <div className="mb-2 flex items-center gap-2.5">
          <span className="grid size-[30px] place-items-center rounded-full bg-accent text-white">
            <Check className="size-4" />
          </span>
          <span className="font-display text-xl font-extrabold leading-none tracking-tight text-ink">
            2FA activado
          </span>
        </div>
        <p className="text-[13.5px] leading-relaxed text-ink-muted">
          Tu cuenta ya está protegida con verificación en dos pasos. Los códigos
          de respaldo (para entrar si pierdes tu teléfono) estarán disponibles
          próximamente.
        </p>
      </div>
      <div className="px-7 py-4">
        <div
          aria-hidden
          className="grid grid-cols-2 gap-x-6 gap-y-2.5 rounded-[10px] border border-border bg-surface-soft p-4 font-mono text-[13px] tracking-wide text-ink-faint opacity-60"
        >
          {placeholders.map((c, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={i}>{c}</span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled
            title="Disponible próximamente"
            className="flex flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2.5 text-[12.5px] font-medium text-ink-faint"
          >
            <Copy className="size-3.5" /> Copiar
          </button>
          <button
            type="button"
            disabled
            title="Disponible próximamente"
            className="flex flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2.5 text-[12.5px] font-medium text-ink-faint"
          >
            <Download className="size-3.5" /> Descargar
          </button>
        </div>
        <p className="mt-2 font-mono text-[10px] text-ink-faint">
          Códigos de respaldo diferidos: requieren backend propio (tabla + RPC);
          la API MFA de Supabase no los emite.
        </p>
      </div>
      <div className="flex justify-end border-t border-border bg-surface-soft px-7 py-3.5">
        <button
          type="button"
          onClick={onFinish}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          Finalizar
        </button>
      </div>
    </>
  );
}
