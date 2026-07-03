"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  Calculator,
  MessageCircle,
  Plus,
  Search,
  UserPlus,
  X,
} from "lucide-react";

import {
  WhatsAppComposer,
  type ComposerPatient,
} from "@/components/whatsapp/whatsapp-composer";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type FabPatient = { id: string; name: string; phone: string | null };

type Panel = null | "menu" | "message" | "calc";

export function QuickFab({ patients }: { patients: FabPatient[] }) {
  const [panel, setPanel] = useState<Panel>(null);

  return (
    <>
      {/* Botón flotante */}
      <div className="fixed bottom-6 right-6 z-40">
        {panel === "menu" ? (
          <div className="mb-3 flex flex-col items-end gap-2">
            <Link
              href="/dashboard/patients/new"
              onClick={() => setPanel(null)}
              className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-lg ring-1 ring-border hover:bg-surface-soft"
            >
              <UserPlus className="size-4 text-accent" />
              Nuevo paciente
            </Link>
            <Link
              href="/dashboard/appointments"
              onClick={() => setPanel(null)}
              className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-lg ring-1 ring-border hover:bg-surface-soft"
            >
              <CalendarPlus className="size-4 text-accent" />
              Nueva cita
            </Link>
            <button
              type="button"
              onClick={() => setPanel("message")}
              className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-lg ring-1 ring-border hover:bg-surface-soft"
            >
              <MessageCircle className="size-4 text-[#25D366]" />
              Mensaje rápido
            </button>
            <button
              type="button"
              onClick={() => setPanel("calc")}
              className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-lg ring-1 ring-border hover:bg-surface-soft"
            >
              <Calculator className="size-4 text-accent" />
              Calculadora rápida
            </button>
          </div>
        ) : null}
        <button
          type="button"
          aria-label="Acciones rápidas"
          onClick={() => setPanel((p) => (p === "menu" ? null : "menu"))}
          className="grid size-14 place-items-center rounded-full bg-accent text-white shadow-xl transition-transform hover:scale-105"
        >
          <Plus
            className={cn(
              "size-6 transition-transform",
              panel === "menu" && "rotate-45",
            )}
          />
        </button>
      </div>

      {panel === "message" ? (
        <QuickMessageModal
          patients={patients}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === "calc" ? (
        <CalculatorModal onClose={() => setPanel(null)} />
      ) : null}
    </>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <h2 className="kc-eyebrow">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function QuickMessageModal({
  patients,
  onClose,
}: {
  patients: FabPatient[];
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<ComposerPatient | null>(null);

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (n ? patients.filter((p) => p.name.toLowerCase().includes(n)) : patients).slice(
      0,
      8,
    );
  }, [patients, q]);

  // Una vez elegido el paciente, el composer toma el control (chips + preview +
  // confirmación). "Enviar a otro paciente" vuelve al selector.
  if (selected) {
    return (
      <WhatsAppComposer
        patient={selected}
        onClose={onClose}
        onSendAnother={() => {
          setSelected(null);
          setQ("");
        }}
      />
    );
  }

  return (
    <Modal title="Mensaje rápido" onClose={onClose}>
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar paciente"
          className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface py-2 pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
        />
      </div>
      <ul className="space-y-1">
        {filtered.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() =>
                setSelected({ id: p.id, name: p.name, phone: p.phone })
              }
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-soft"
            >
              <span>{p.name}</span>
              <span className="font-mono text-[11px] text-ink-faint">
                {p.phone ?? "sin teléfono"}
              </span>
            </button>
          </li>
        ))}
        {filtered.length === 0 ? (
          <li className="px-3 py-2 text-sm text-ink-muted">Sin resultados.</li>
        ) : null}
      </ul>
    </Modal>
  );
}

const ACTIVITY: { value: string; label: string; factor: number }[] = [
  { value: "1.2", label: "Sedentario", factor: 1.2 },
  { value: "1.375", label: "Ligero (1-3 días)", factor: 1.375 },
  { value: "1.55", label: "Moderado (3-5 días)", factor: 1.55 },
  { value: "1.725", label: "Activo (6-7 días)", factor: 1.725 },
  { value: "1.9", label: "Muy activo", factor: 1.9 },
];

function CalculatorModal({ onClose }: { onClose: () => void }) {
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<"male" | "female">("female");
  const [factor, setFactor] = useState("1.55");

  const w = Number(weight);
  const h = Number(height);
  const a = Number(age);
  const f = Number(factor);
  const valid = w > 0 && h > 0 && a > 0;

  const imc = w > 0 && h > 0 ? w / Math.pow(h / 100, 2) : null;
  const geb = valid
    ? sex === "male"
      ? 10 * w + 6.25 * h - 5 * a + 5
      : 10 * w + 6.25 * h - 5 * a - 161
    : null;
  const get = geb != null ? geb * f : null;
  const proteinG = w > 0 ? Math.round(w * 1.8) : null;
  const fatG = get != null ? Math.round((get * 0.25) / 9) : null;
  const carbsG =
    get != null && proteinG != null && fatG != null
      ? Math.round((get - (proteinG * 4 + fatG * 9)) / 4)
      : null;

  return (
    <Modal title="Calculadora rápida" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Peso (kg)" value={weight} onChange={setWeight} />
        <Field label="Altura (cm)" value={height} onChange={setHeight} />
        <Field label="Edad" value={age} onChange={setAge} />
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Sexo
          </span>
          <Select
            value={sex}
            onChange={(e) => setSex(e.target.value as "male" | "female")}
          >
            <option value="female">Femenino</option>
            <option value="male">Masculino</option>
          </Select>
        </label>
        <label className="col-span-2 flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Actividad
          </span>
          <Select value={factor} onChange={(e) => setFactor(e.target.value)}>
            {ACTIVITY.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Result label="IMC" value={imc != null ? imc.toFixed(1) : "—"} />
        <Result label="GEB (kcal)" value={geb != null ? Math.round(geb).toString() : "—"} />
        <Result label="GET (kcal)" value={get != null ? Math.round(get).toString() : "—"} />
        <Result
          label="Proteína / Grasa / Carbos"
          value={
            proteinG != null
              ? `${proteinG} / ${fatG} / ${carbsG} g`
              : "—"
          }
        />
      </div>
      <p className="mt-3 font-mono text-[10px] text-ink-faint">
        Mifflin-St Jeor · proteína 1.8 g/kg · grasa 25% del GET. Herramienta de
        consulta, no persiste.
      </p>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        {label}
      </span>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
      />
    </label>
  );
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-soft px-3 py-2.5">
      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
        {label}
      </p>
      <p className="mt-0.5 font-display text-lg font-extrabold text-ink">
        {value}
      </p>
    </div>
  );
}
