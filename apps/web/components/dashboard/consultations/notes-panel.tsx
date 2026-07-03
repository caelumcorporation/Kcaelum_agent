"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  FileText,
} from "lucide-react";

import { AutosaveIndicator } from "@/components/ui/autosave-indicator";
import { useAutosave } from "@/lib/hooks/use-autosave";
import { cn } from "@/lib/utils";

// ─────────── tipos de datos (cargados server-side) ───────────

export type PrevConsultation = {
  id: string;
  type: string;
  date: string | null;
  isFirst: boolean;
  motivo: string | null;
  internalNotes: string | null;
  anamnesisText: string | null;
  tasksPatient: string | null;
  tasksProfessional: string | null;
  reportedCompliance: number | null;
  symptoms: string[];
  medicationChanges: string | null;
};

export type ReporteSemanal = {
  id: string;
  fecha: string | null;
  semanaPlan: number | null;
  peso: number | null;
  resumen: string;
  responses: Record<string, unknown>;
};

export type OnboardingResp = {
  id: string;
  completedAt: string | null;
  responses: Record<string, unknown>;
};

type Tab = "current" | "previous" | "questionnaires";

const TYPE_LABEL: Record<string, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  domicilio: "Domicilio",
  cuestionario: "Cuestionario",
};

const QUICK_TAGS = ["#importante", "#seguir", "#siguiente-consulta"];

function fmtDateShort(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function agoLabel(savedAt: number | null): string {
  if (!savedAt) return "";
  const s = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
  if (s < 5) return "Guardado recién";
  if (s < 60) return `Guardado hace ${s} seg`;
  const m = Math.floor(s / 60);
  return `Guardado hace ${m} min`;
}

export function ConsultationNotesPanel({
  initialNotes,
  saveAction,
  initialTasksPatient = "",
  initialTasksProfessional = "",
  saveTasksPatient,
  saveTasksProfessional,
  previousConsultations,
  reportes,
  onboardings,
}: {
  initialNotes: string;
  saveAction: (text: string) => Promise<{ savedAt: string }>;
  initialTasksPatient?: string;
  initialTasksProfessional?: string;
  saveTasksPatient?: (text: string) => Promise<{ savedAt: string }>;
  saveTasksProfessional?: (text: string) => Promise<{ savedAt: string }>;
  previousConsultations: PrevConsultation[];
  reportes: ReporteSemanal[];
  onboardings: OnboardingResp[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<Tab>("current");

  // Recordar abierto/cerrado entre consultas (default abierto).
  useEffect(() => {
    if (window.localStorage.getItem("kc-notes-collapsed") === "true") {
      setCollapsed(true);
    }
  }, []);

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      const next = !c;
      window.localStorage.setItem("kc-notes-collapsed", String(next));
      return next;
    });
  const [notes, setNotes] = useState(initialNotes);
  const [savedAt, setSavedAt] = useState<number | null>(
    initialNotes ? Date.now() : null,
  );
  const [, forceTick] = useState(0);
  const [modal, setModal] = useState<{
    title: string;
    responses: Record<string, unknown>;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const notesRef = useRef(notes);
  notesRef.current = notes;

  const doSave = useCallback(async () => {
    if (!dirtyRef.current || savingRef.current) return;
    savingRef.current = true;
    dirtyRef.current = false;
    try {
      const res = await saveAction(notesRef.current);
      setSavedAt(new Date(res.savedAt).getTime());
    } catch {
      dirtyRef.current = true; // reintenta en el próximo ciclo
    } finally {
      savingRef.current = false;
    }
  }, [saveAction]);

  // Autoguardado cada 5 seg si hay cambios pendientes.
  useEffect(() => {
    const t = setInterval(doSave, 5000);
    return () => clearInterval(t);
  }, [doSave]);

  // Refresca el label "Guardado hace X seg".
  useEffect(() => {
    const t = setInterval(() => forceTick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);

  // Guarda al desmontar / cerrar pestaña si quedó algo pendiente.
  useEffect(() => {
    return () => {
      void doSave();
    };
  }, [doSave]);

  // Atajos: ⌘/ enfoca el textarea · ⌘⇧T inserta marca de tiempo.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "/") {
        e.preventDefault();
        setCollapsed(false);
        setTab("current");
        // espera al render del textarea
        setTimeout(() => textareaRef.current?.focus(), 0);
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        insertAtCursor(
          `[${new Date().toLocaleTimeString("es-PE", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}] `,
        );
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Reemplaza el rango [start,end) por `snippet` y deja el cursor al final.
  function replaceRange(start: number, end: number, snippet: string) {
    const el = textareaRef.current;
    if (!el) {
      setNotes((n) => n + snippet);
      dirtyRef.current = true;
      return;
    }
    const next = el.value.slice(0, start) + snippet + el.value.slice(end);
    setNotes(next);
    dirtyRef.current = true;
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function insertAtCursor(snippet: string) {
    const el = textareaRef.current;
    if (!el) {
      setNotes((n) => n + snippet);
      dirtyRef.current = true;
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    replaceRange(start, end, snippet);
  }

  // Inserta un hashtag en su propia línea: si el cursor está al final de una
  // línea con texto, antepone un salto de línea; si la línea está vacía, lo
  // inserta tal cual. Siempre deja el cursor tras el hashtag + espacio.
  function insertHashtag(tag: string) {
    const el = textareaRef.current;
    if (!el) {
      setNotes((n) => `${n}${tag} `);
      dirtyRef.current = true;
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    // Texto de la línea actual antes del cursor.
    const lineStart = el.value.lastIndexOf("\n", start - 1) + 1;
    const beforeCursorOnLine = el.value.slice(lineStart, start);
    const lineHasText = beforeCursorOnLine.trim().length > 0;
    const snippet = lineHasText ? `\n${tag} ` : `${tag} `;
    replaceRange(start, end, snippet);
  }

  // Enter automático tipo lista de viñetas dentro del textarea.
  function handleTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    const el = e.currentTarget;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const lineStart = el.value.lastIndexOf("\n", start - 1) + 1;
    const currentLine = el.value.slice(lineStart, start);

    const isBullet = /^\s*-\s/.test(currentLine);
    const bulletContent = currentLine.replace(/^\s*-\s?/, "").trim();
    const startsWithHashtag = /^\s*#\S/.test(currentLine);

    if (isBullet) {
      if (bulletContent.length === 0) {
        // Bullet vacío → romper la lista: borra el "- " y baja una línea.
        e.preventDefault();
        replaceRange(lineStart, end, "\n");
        return;
      }
      // Continúa la lista.
      e.preventDefault();
      replaceRange(start, end, "\n- ");
      return;
    }

    if (startsWithHashtag) {
      // Tras un hashtag, abre una viñeta para anotar el detalle.
      e.preventDefault();
      replaceRange(start, end, "\n- ");
      return;
    }

    if (currentLine.trim().length > 0) {
      // Línea con texto que no es viñeta → empieza una lista de viñetas.
      e.preventDefault();
      replaceRange(start, end, "\n- ");
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "current", label: "Esta consulta" },
    { key: "previous", label: "Anteriores" },
    { key: "questionnaires", label: "Cuestion." },
  ];

  return (
    <div
      className={cn(
        "rounded-xl border bg-surface",
        collapsed ? "border-border" : "border-l-[3px] border-l-accent border-border",
      )}
    >
      <div className="flex items-center justify-between px-4 pt-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
          Notas de esta consulta
        </span>
        <div className="flex items-center gap-2">
          {!collapsed && savedAt ? (
            <span className="hidden items-center gap-1.5 sm:flex">
              <span className="size-1.5 animate-kc-pulse rounded-full bg-accent" />
              <span className="font-mono text-[9px] text-ink-faint">
                {agoLabel(savedAt)}
              </span>
            </span>
          ) : null}
          <button
            type="button"
            onClick={toggleCollapsed}
            className="text-ink-faint transition-colors hover:text-ink"
            aria-label={collapsed ? "Expandir notas" : "Minimizar notas"}
          >
            {collapsed ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronUp className="size-4" />
            )}
          </button>
        </div>
      </div>

      {collapsed ? null : (
        <div className="p-4 pt-3">
          {/* Tabs segmentadas */}
          <div className="mb-3 flex gap-0.5 rounded-lg bg-surface-soft p-0.5">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex-1 rounded-md px-1 py-1.5 text-center text-[11.5px] transition-colors",
                  tab === t.key
                    ? "bg-surface font-semibold text-ink shadow-sm"
                    : "text-ink-muted hover:bg-surface/60 hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "current" ? (
            <div>
              <textarea
                ref={textareaRef}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  dirtyRef.current = true;
                }}
                onKeyDown={handleTextareaKeyDown}
                onBlur={() => void doSave()}
                rows={9}
                placeholder="Lo que el paciente cuenta, observaciones, ideas para el plan…"
                className="min-h-[170px] w-full resize-y rounded-lg border border-border-strong bg-surface-soft p-3.5 text-[12.5px] leading-relaxed text-ink outline-none placeholder:text-ink-faint focus:border-accent"
              />
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {QUICK_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => insertHashtag(tag)}
                    className="rounded-md border border-accent/20 bg-accent-glow px-2 py-1 font-mono text-[9.5px] text-accent transition-colors hover:border-accent hover:bg-accent hover:text-white"
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 flex gap-3 font-mono text-[9px] text-ink-faint">
                <span>⌘/ enfocar</span>
                <span>⌘⇧T marca de tiempo</span>
              </div>

              {/* Tareas de la consulta (bug #3) */}
              {saveTasksPatient ? (
                <TaskList
                  title="Tareas para el paciente"
                  initial={initialTasksPatient}
                  saveAction={saveTasksPatient}
                />
              ) : null}
              {saveTasksProfessional ? (
                <TaskList
                  title="Tareas para el nutricionista"
                  initial={initialTasksProfessional}
                  saveAction={saveTasksProfessional}
                />
              ) : null}
            </div>
          ) : null}

          {tab === "previous" ? (
            <PreviousTab consultations={previousConsultations} />
          ) : null}

          {tab === "questionnaires" ? (
            <QuestionnairesTab
              reportes={reportes}
              onboardings={onboardings}
              onView={(title, responses) => setModal({ title, responses })}
            />
          ) : null}
        </div>
      )}

      {modal ? (
        <ResponsesModal
          title={modal.title}
          responses={modal.responses}
          onClose={() => setModal(null)}
        />
      ) : null}
    </div>
  );
}

// ─────────── Tareas de la consulta (autoguardado + autonumeración) ───────────

// Textarea con autoguardado debounced (800 ms) y numeración automática: al
// presionar Enter en una línea con texto, inserta "\n{N}.- " con el siguiente
// número correlativo. Si el textarea está vacío y recibe foco, prepuebla "1.- ".
function TaskList({
  title,
  initial,
  saveAction,
}: {
  title: string;
  initial: string;
  saveAction: (text: string) => Promise<{ savedAt: string }>;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);

  // Autoguardado universal: persiste con debounce ante cualquier cambio de value.
  const { state, lastSavedAt, flush } = useAutosave({
    value,
    debounceMs: 800,
    onSave: async (v) => {
      await saveAction(v);
    },
  });

  function setAndSave(next: string) {
    setValue(next);
  }

  // Posiciona el cursor al final del valor del textarea tras el próximo render.
  function focusAtEnd() {
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      const pos = el.value.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function handleFocus() {
    if (value.trim() === "") {
      setAndSave("1.- ");
      focusAtEnd();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    const el = e.currentTarget;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const lineStart = el.value.lastIndexOf("\n", start - 1) + 1;
    const currentLine = el.value.slice(lineStart, start);
    // Línea vacía → Enter normal (permite líneas en blanco entre tareas).
    if (currentLine.trim() === "") return;
    e.preventDefault();
    // Siguiente número correlativo: cuenta las líneas numeradas hasta el cursor.
    const before = el.value.slice(0, start);
    const count = (before.match(/^\s*\d+\.-/gm) ?? []).length;
    const snippet = `\n${count + 1}.- `;
    const next = el.value.slice(0, start) + snippet + el.value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      const node = ref.current;
      if (!node) return;
      node.focus();
      const pos = start + snippet.length;
      node.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className="mt-4 border-t border-border/60 pt-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h4 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          {title}
        </h4>
        <AutosaveIndicator
          state={state}
          lastSavedAt={lastSavedAt}
          onRetry={() => void flush()}
        />
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => setAndSave(e.target.value)}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onBlur={() => void flush()}
        rows={4}
        placeholder="Enter agrega 1.- 2.- 3.- automáticamente…"
        className="w-full resize-y rounded-lg border border-border-strong bg-surface-soft p-3 text-[12px] leading-relaxed text-ink outline-none placeholder:text-ink-faint focus:border-accent"
      />
    </div>
  );
}

// ─────────── Tab "Anteriores" ───────────

function PreviousTab({ consultations }: { consultations: PrevConsultation[] }) {
  const [filter, setFilter] = useState<"all" | "control" | "first">("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  if (consultations.length === 0) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 px-3 text-center">
        <div className="grid size-11 place-items-center rounded-xl border border-border bg-surface-soft">
          <Clock className="size-5 text-ink-faint" aria-hidden="true" />
        </div>
        <div className="text-sm font-semibold text-ink-muted">
          Primera consulta
        </div>
        <p className="text-[12.5px] leading-relaxed text-ink-faint">
          Todavía no hay historial con este paciente.
        </p>
      </div>
    );
  }

  const filtered = consultations.filter((c) =>
    filter === "all"
      ? true
      : filter === "first"
        ? c.isFirst
        : !c.isFirst,
  );

  const filters: { key: "all" | "control" | "first"; label: string }[] = [
    { key: "all", label: "Todas" },
    { key: "control", label: "Control" },
    { key: "first", label: "Primera" },
  ];

  return (
    <div>
      <div className="mb-3.5 flex gap-1.5">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full px-2.5 py-1 font-mono text-[9.5px] transition-colors",
              filter === f.key
                ? "bg-accent text-white"
                : "border border-border bg-surface-soft text-ink-muted hover:border-ink-faint",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        {filtered.map((c) => {
          const isOpen = expanded === c.id;
          // Para primera consulta, anamnesis_text suele duplicar el motivo
          // (la action lo copia). Evita mostrarlo dos veces.
          const anamnesisDistinct =
            c.anamnesisText &&
            c.anamnesisText.trim() !== (c.motivo ?? "").trim()
              ? c.anamnesisText
              : null;
          const hasContent = Boolean(
            (c.motivo && c.motivo.trim()) ||
              (c.internalNotes && c.internalNotes.trim()) ||
              (anamnesisDistinct && anamnesisDistinct.trim()) ||
              (c.tasksPatient && c.tasksPatient.trim()) ||
              (c.tasksProfessional && c.tasksProfessional.trim()),
          );
          return (
            <div
              key={c.id}
              className="rounded-xl border border-border bg-surface-soft p-3.5"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Calendar className="size-3 text-accent" aria-hidden="true" />
                <span className="font-mono text-[10px] text-ink-muted">
                  {fmtDateShort(c.date)}
                </span>
                <span className="rounded bg-accent-glow px-1.5 py-0.5 font-mono text-[9px] text-accent">
                  {c.isFirst ? "Primera" : "Control"} ·{" "}
                  {TYPE_LABEL[c.type] ?? c.type}
                </span>
              </div>

              {!hasContent ? (
                <p className="text-[12px] italic leading-relaxed text-ink-faint">
                  Sin notas registradas en esta consulta.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {/* Motivo de consulta (solo primera) en fila destacada. */}
                  {c.isFirst && c.motivo && c.motivo.trim() ? (
                    <div className="rounded-lg border border-accent/20 bg-accent-glow px-2.5 py-2">
                      <span className="font-mono text-[9px] uppercase tracking-wide text-accent">
                        Motivo de consulta
                      </span>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-ink">
                        {c.motivo}
                      </p>
                    </div>
                  ) : null}

                  {/* Notas internas del nutri (panel flotante). */}
                  {c.internalNotes && c.internalNotes.trim() ? (
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                        Notas
                      </span>
                      <p
                        className={cn(
                          "mt-0.5 whitespace-pre-line text-[12px] leading-relaxed text-ink",
                          isOpen ? "" : "line-clamp-3",
                        )}
                      >
                        {highlightHashtags(c.internalNotes)}
                      </p>
                    </div>
                  ) : null}

                  {/* Relato / anamnesis (cuando difiere del motivo). */}
                  {anamnesisDistinct ? (
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                        Anamnesis
                      </span>
                      <p
                        className={cn(
                          "mt-0.5 whitespace-pre-line text-[12px] leading-relaxed text-ink",
                          isOpen ? "" : "line-clamp-3",
                        )}
                      >
                        {highlightHashtags(anamnesisDistinct)}
                      </p>
                    </div>
                  ) : null}

                  {/* Tareas (solo al expandir). */}
                  {isOpen && c.tasksPatient && c.tasksPatient.trim() ? (
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                        Tareas para el paciente
                      </span>
                      <p className="mt-0.5 whitespace-pre-line text-[11.5px] leading-relaxed text-ink-muted">
                        {c.tasksPatient}
                      </p>
                    </div>
                  ) : null}
                  {isOpen &&
                  c.tasksProfessional &&
                  c.tasksProfessional.trim() ? (
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                        Tareas para el nutricionista
                      </span>
                      <p className="mt-0.5 whitespace-pre-line text-[11.5px] leading-relaxed text-ink-muted">
                        {c.tasksProfessional}
                      </p>
                    </div>
                  ) : null}
                </div>
              )}

              {(c.reportedCompliance != null || c.symptoms.length > 0) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.reportedCompliance != null ? (
                    <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">
                      cumpl. {c.reportedCompliance}%
                    </span>
                  ) : null}
                  {isOpen
                    ? c.symptoms.map((s) => (
                        <span
                          key={s}
                          className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[9px] text-accent"
                        >
                          {s}
                        </span>
                      ))
                    : null}
                </div>
              )}

              {isOpen && c.medicationChanges ? (
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
                  <span className="font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                    Medicación:{" "}
                  </span>
                  {c.medicationChanges}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : c.id)}
                className="mt-2 text-[11.5px] font-medium text-accent"
              >
                {isOpen ? "Ver menos ↑" : "Ver detalle ↓"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────── Tab "Cuestionarios" ───────────

function QuestionnairesTab({
  reportes,
  onboardings,
  onView,
}: {
  reportes: ReporteSemanal[];
  onboardings: OnboardingResp[];
  onView: (title: string, responses: Record<string, unknown>) => void;
}) {
  if (reportes.length === 0 && onboardings.length === 0) {
    return (
      <div className="flex min-h-[190px] flex-col items-center justify-center gap-3 px-3 text-center">
        <div className="grid size-11 place-items-center rounded-xl border border-border bg-surface-soft">
          <FileText className="size-5 text-ink-faint" aria-hidden="true" />
        </div>
        <p className="text-[12.5px] leading-relaxed text-ink-faint">
          Aún no hay cuestionarios completados.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {reportes.map((r) => (
        <div
          key={r.id}
          className="rounded-xl border border-border bg-surface-soft p-3.5"
        >
          <div className="mb-2 flex items-center gap-2">
            <ClipboardList className="size-3 text-accent" aria-hidden="true" />
            <span className="font-mono text-[10px] text-ink-muted">
              Reporte semanal · {fmtDateShort(r.fecha)}
            </span>
          </div>
          {r.peso != null ? (
            <div className="mb-1.5 flex items-baseline gap-1">
              <span className="font-display text-xl font-extrabold leading-none text-ink">
                {r.peso}
              </span>
              <span className="font-mono text-[9px] uppercase text-ink-faint">
                kg
              </span>
            </div>
          ) : null}
          <p className="text-[11px] leading-relaxed text-ink-muted">
            {r.resumen}
          </p>
          <button
            type="button"
            onClick={() => onView(`Reporte semanal · ${fmtDateShort(r.fecha)}`, r.responses)}
            className="mt-2 text-[11.5px] font-medium text-accent"
          >
            Ver respuestas →
          </button>
        </div>
      ))}

      {onboardings.map((o) => (
        <div
          key={o.id}
          className="rounded-xl bg-accent p-3.5 text-white"
        >
          <div className="mb-1.5 flex items-center gap-2">
            <ClipboardList
              className="size-3 text-accent-bright"
              aria-hidden="true"
            />
            <span className="font-mono text-[10px] text-white/70">
              Cuestionario de onboarding · {fmtDateShort(o.completedAt)}
            </span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-white/90">
            Anamnesis inicial completada por el paciente.
          </p>
          <button
            type="button"
            onClick={() =>
              onView(
                `Onboarding · ${fmtDateShort(o.completedAt)}`,
                o.responses,
              )
            }
            className="mt-2 text-[11.5px] font-medium text-accent-bright"
          >
            Ver respuestas →
          </button>
        </div>
      ))}
    </div>
  );
}

// ─────────── Modal de respuestas estructuradas ───────────

function ResponsesModal({
  title,
  responses,
  onClose,
}: {
  title: string;
  responses: Record<string, unknown>;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const entries = flatten(responses);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="font-display-sans text-lg font-semibold text-ink">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-xs text-ink-muted hover:text-ink"
          >
            Cerrar ✕
          </button>
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-ink-muted">Sin respuestas registradas.</p>
        ) : (
          <dl className="space-y-2.5">
            {entries.map(([k, v]) => (
              <div
                key={k}
                className="flex flex-col gap-0.5 border-b border-border/60 pb-2.5"
              >
                <dt className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
                  {k}
                </dt>
                <dd className="text-sm text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

// Resalta los #hashtags dentro de un texto plano, preservando los saltos.
function highlightHashtags(text: string): React.ReactNode[] {
  // Captura tokens #palabra (letras, números y guiones).
  const parts = text.split(/(#[\p{L}\p{N}_-]+)/u);
  return parts.map((part, i) =>
    /^#[\p{L}\p{N}_-]+$/u.test(part) ? (
      <span key={i} className="text-accent font-semibold">
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

// Aplana un JSONB de respuestas a pares [label, valor] legibles.
function flatten(
  obj: Record<string, unknown>,
  prefix = "",
): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, value] of Object.entries(obj)) {
    const label = prefix ? `${prefix} · ${key}` : key;
    if (value == null || value === "") continue;
    if (Array.isArray(value)) {
      out.push([label, value.map((x) => String(x)).join(", ")]);
    } else if (typeof value === "object") {
      out.push(...flatten(value as Record<string, unknown>, label));
    } else {
      out.push([label, String(value)]);
    }
  }
  return out;
}
