import Link from "next/link";
import { cookies } from "next/headers";
import {
  Archive,
  Dumbbell,
  FileText,
  Plus,
  Search,
  Upload,
  UserPlus,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  ManageTagsModal,
  type TagDef,
} from "@/components/dashboard/patients/manage-tags-modal";
import { PatientRowActions } from "@/components/dashboard/patients/patient-row-actions";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { cn, formatGoal } from "@/lib/utils";

import { createTag, deleteTag } from "./tags-actions";

type SearchParams = Promise<{
  q?: string;
  goal?: string;
  estado?: string;
  tag?: string;
  deportista?: string;
}>;

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const goal = sp.goal ?? "";
  // Toggle binario Activos · N | Archivados · M. Mantenemos compat con el valor
  // legacy "todos"/"archivado"; cualquier otro cae a "activo".
  const estado =
    sp.estado === "archivado" || sp.estado === "todos" ? sp.estado : "activo";
  const tagFilter = sp.tag ?? "";
  const deportistaFilter = sp.deportista === "1";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Catálogo de tags del nutri.
  const { data: tagRows } = await supabase
    .from("patient_tag_catalog")
    .select("id, name, color")
    .order("name", { ascending: true });
  const tags: TagDef[] = tagRows ?? [];

  // Si filtra por tag, primero resolvemos qué pacientes lo tienen.
  let tagPatientIds: string[] | null = null;
  if (tagFilter) {
    const { data: assigns } = await supabase
      .from("patient_tag_assignments")
      .select("patient_id")
      .eq("tag_id", tagFilter);
    tagPatientIds = (assigns ?? []).map((a) => a.patient_id);
    if (tagPatientIds.length === 0) tagPatientIds = ["00000000-0000-0000-0000-000000000000"];
  }

  // Conteos para el toggle Activos · N | Archivados · M (2 queries de cabecera).
  const [{ count: activeCount }, { count: archivedCount }] = await Promise.all([
    supabase
      .from("patients")
      .select("id", { count: "exact", head: true })
      .eq("active", true),
    supabase
      .from("patients")
      .select("id", { count: "exact", head: true })
      .eq("active", false),
  ]);

  let query = supabase
    .from("patients")
    .select(
      "id, full_name, email, whatsapp_number, phone, goal, active, created_at, birth_date, gender, last_contacted_at",
    )
    .order("created_at", { ascending: false });

  if (estado === "activo") query = query.eq("active", true);
  else if (estado === "archivado") query = query.eq("active", false);
  if (goal) query = query.eq("goal", goal);
  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%,whatsapp_number.ilike.%${q}%`,
    );
  }
  if (tagPatientIds) query = query.in("id", tagPatientIds);
  if (deportistaFilter) query = query.eq("is_athlete", true);

  let { data: patients, error } = await query;
  // Tolerante: si is_athlete (mig 0071) aún no existe, el filtro provoca un
  // error 42703. En ese caso reintentamos sin el filtro deportista.
  if (error && deportistaFilter && error.code === "42703") {
    let retry = supabase
      .from("patients")
      .select(
        "id, full_name, email, whatsapp_number, phone, goal, active, created_at, birth_date, gender, last_contacted_at",
      )
      .order("created_at", { ascending: false });
    if (estado === "activo") retry = retry.eq("active", true);
    else if (estado === "archivado") retry = retry.eq("active", false);
    if (goal) retry = retry.eq("goal", goal);
    if (q) {
      retry = retry.or(
        `full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%,whatsapp_number.ilike.%${q}%`,
      );
    }
    if (tagPatientIds) retry = retry.in("id", tagPatientIds);
    const retried = await retry;
    patients = retried.data;
    error = retried.error;
  }
  const patientList = patients ?? [];

  // Objetivos multi (mig 0074): query tolerante y separada. Si la columna
  // `goals` aún no existe, el error deja el mapa vacío y la tabla cae al enum
  // legacy `goal`. Evita hacer schema-sensitive el query principal (U2).
  const goalsByPatient = new Map<string, string[]>();
  if (patientList.length > 0) {
    const { data: goalsRows } = await supabase
      .from("patients")
      .select("id, goals")
      .in(
        "id",
        patientList.map((p) => p.id),
      );
    for (const r of goalsRows ?? []) {
      const arr = Array.isArray((r as { goals?: unknown }).goals)
        ? ((r as { goals?: string[] }).goals ?? []).filter(Boolean)
        : [];
      if (arr.length > 0) goalsByPatient.set(r.id as string, arr);
    }
  }

  // Mensajes del portal sin leer por paciente (badge de chat). Tolerante si la
  // migración 0048 no está aplicada (devuelve error → mapa vacío).
  const unreadByPatient = new Map<string, number>();
  if (patientList.length > 0) {
    const { data: unread } = await supabase
      .from("portal_messages")
      .select("patient_id")
      .eq("sender", "patient")
      .is("read_at", null)
      .in(
        "patient_id",
        patientList.map((p) => p.id),
      );
    for (const m of unread ?? []) {
      unreadByPatient.set(
        m.patient_id,
        (unreadByPatient.get(m.patient_id) ?? 0) + 1,
      );
    }
  }

  // Chips de tags por paciente (1 query para todos los visibles).
  const tagsByPatient = new Map<string, TagDef[]>();
  if (patientList.length > 0 && tags.length > 0) {
    const { data: assigns } = await supabase
      .from("patient_tag_assignments")
      .select("patient_id, tag_id")
      .in(
        "patient_id",
        patientList.map((p) => p.id),
      );
    const tagById = new Map(tags.map((t) => [t.id, t]));
    for (const a of assigns ?? []) {
      const t = tagById.get(a.tag_id);
      if (!t) continue;
      const arr = tagsByPatient.get(a.patient_id) ?? [];
      arr.push(t);
      tagsByPatient.set(a.patient_id, arr);
    }
  }

  // Última medición (fecha + peso) por paciente: 1 query, nos quedamos con la
  // más reciente de cada uno (ordenadas desc por measured_at).
  const lastMedByPatient = new Map<
    string,
    { measured_at: string; weight_kg: number | null }
  >();
  // Primera medición (la más ANTIGUA) por paciente. Como recorremos las
  // mediciones ordenadas desc, basta con sobreescribir siempre: al terminar el
  // bucle queda la última iterada = la más antigua. Sirve para el delta de peso.
  const firstMedByPatient = new Map<
    string,
    { measured_at: string; weight_kg: number | null }
  >();
  if (patientList.length > 0) {
    const { data: meas } = await supabase
      .from("measurements")
      .select("patient_id, measured_at, weight_kg")
      .in(
        "patient_id",
        patientList.map((p) => p.id),
      )
      .order("measured_at", { ascending: false });
    for (const m of meas ?? []) {
      if (!lastMedByPatient.has(m.patient_id)) {
        lastMedByPatient.set(m.patient_id, {
          measured_at: m.measured_at,
          weight_kg: m.weight_kg,
        });
      }
      firstMedByPatient.set(m.patient_id, {
        measured_at: m.measured_at,
        weight_kg: m.weight_kg,
      });
    }
  }

  // Adherencia 14d por paciente, derivada de meal_logs (mismo criterio que la
  // pantalla de Adherencia: 5 comidas/día como ideal). 1 query de ventana.
  const ADH_DAYS = 14;
  const ADH_MEALS_PER_DAY = 5;
  const logCountByPatient = new Map<string, number>();
  if (patientList.length > 0) {
    const sinceAdh = new Date(
      Date.now() - ADH_DAYS * 86400000,
    ).toISOString();
    const { data: logs } = await supabase
      .from("meal_logs")
      .select("patient_id")
      .in(
        "patient_id",
        patientList.map((p) => p.id),
      )
      .gte("logged_at", sinceAdh);
    for (const l of logs ?? []) {
      logCountByPatient.set(
        l.patient_id,
        (logCountByPatient.get(l.patient_id) ?? 0) + 1,
      );
    }
  }
  const adherenceByPatient = new Map<string, number | null>();
  for (const p of patientList) {
    const n = logCountByPatient.get(p.id);
    if (n === undefined) {
      adherenceByPatient.set(p.id, null);
    } else {
      adherenceByPatient.set(
        p.id,
        Math.min(100, Math.round((n / (ADH_DAYS * ADH_MEALS_PER_DAY)) * 100)),
      );
    }
  }

  void user;

  return (
    // space-y-4 (antes -6) + sin eyebrow redundante: reduce el alto del header
    // para que se vean 3-4 filas de la tabla sin scroll en viewports ~800px (U1).
    <div className="space-y-4">
      <PageHeader
        title="Pacientes"
        sub="Busca, filtra y etiqueta. Crea uno nuevo para empezar a generar planes."
        actions={
          <div className="flex items-center gap-2">
            <ManageTagsModal
              tags={tags}
              createTag={createTag}
              deleteTag={deleteTag}
            />
            <a
              href="/api/patients/report"
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "secondary", size: "default" }))}
            >
              <FileText aria-hidden="true" />
              Reporte PDF
            </a>
            <Link
              href="/dashboard/patients/import"
              className={cn(buttonVariants({ variant: "secondary", size: "default" }))}
            >
              <Upload aria-hidden="true" />
              Importar
            </Link>
            <Link
              href="/dashboard/patients/new"
              className={cn(buttonVariants({ variant: "primary", size: "default" }))}
            >
              <Plus aria-hidden="true" />
              Nuevo paciente
            </Link>
          </div>
        }
      />

      {/* Toggle Activos · N | Archivados · M (cambia el query param `estado`) */}
      <div className="flex items-center justify-between gap-4">
        <div className="inline-flex overflow-hidden rounded-lg border border-[color:var(--border-strong)] bg-surface text-sm">
          <Link
            href={buildEstadoHref("activo", q, goal, tagFilter, deportistaFilter)}
            className={cn(
              "px-4 py-2",
              estado === "activo"
                ? "bg-foreground font-medium text-surface"
                : "text-ink-muted hover:text-ink",
            )}
          >
            Activos · {activeCount ?? 0}
          </Link>
          <Link
            href={buildEstadoHref("archivado", q, goal, tagFilter, deportistaFilter)}
            className={cn(
              "border-l border-[color:var(--border-strong)] px-4 py-2",
              estado === "archivado"
                ? "bg-foreground font-medium text-surface"
                : "text-ink-muted hover:text-ink",
            )}
          >
            Archivados · {archivedCount ?? 0}
          </Link>
        </div>

        {/* Chip filtro Deportistas (toggle is_athlete vía query param) */}
        <Link
          href={buildEstadoHref(estado, q, goal, tagFilter, !deportistaFilter)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
            deportistaFilter
              ? "border-accent bg-accent text-white"
              : "border-[color:var(--border-strong)] bg-surface text-ink-muted hover:text-ink",
          )}
        >
          <Dumbbell className="size-3.5" aria-hidden="true" />
          Deportistas
        </Link>
      </div>

      {/* Búsqueda + filtros (GET) */}
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3"
      >
        <input type="hidden" name="estado" value={estado} />
        {deportistaFilter ? (
          <input type="hidden" name="deportista" value="1" />
        ) : null}
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Buscar
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Nombre, email o teléfono"
              className="w-full rounded-lg border border-[color:var(--border-strong)] bg-surface py-2 pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            Objetivo
          </span>
          <Select name="goal" defaultValue={goal}>
            <option value="">Todos</option>
            <option value="lose_weight">Bajar de peso</option>
            <option value="gain_muscle">Ganar músculo</option>
            <option value="maintain">Mantener</option>
            <option value="health">Salud</option>
            <option value="sports">Deporte</option>
          </Select>
        </label>
        {tags.length > 0 ? (
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              Tag
            </span>
            <Select name="tag" defaultValue={tagFilter}>
              <option value="">Todos</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Aplicar
        </button>
      </form>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          No pudimos cargar tus pacientes: {error.message}
        </div>
      )}

      {!error &&
        patientList.length === 0 &&
        (q || goal || tagFilter || deportistaFilter ? (
          <EmptyState
            icon={Search}
            title="Sin resultados"
            description="Prueba con otros filtros o limpia la búsqueda."
            cta={
              <Link
                href="/dashboard/patients"
                className={cn(buttonVariants({ variant: "secondary" }))}
              >
                Limpiar filtros
              </Link>
            }
          />
        ) : estado === "archivado" ? (
          // Empty state propio de Archivados: sin CTAs de crear/importar.
          <EmptyState
            icon={Archive}
            title="Aún no has archivado pacientes"
            description="Puedes archivar un paciente desde su ficha → menú de 3 puntitos → Archivar paciente. Los pacientes archivados dejan de aparecer en tu listado principal pero conservan toda su historia."
          />
        ) : (
          <EmptyState
            icon={UserPlus}
            title="Aún no tienes pacientes"
            description="Crea el primero o impórtalos desde otro sistema para empezar a generar planes en 30 segundos."
            cta={
              <>
                <Link
                  href="/dashboard/patients/new"
                  className={cn(buttonVariants({ variant: "primary" }))}
                >
                  <Plus aria-hidden="true" /> Nuevo paciente
                </Link>
                <Link
                  href="/dashboard/patients/import"
                  className={cn(buttonVariants({ variant: "secondary" }))}
                >
                  <Upload aria-hidden="true" /> Importar
                </Link>
              </>
            }
          />
        ))}

      {patientList.length > 0 && (
        <div className="rounded-lg border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paciente</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Objetivo</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead>Última med.</TableHead>
                <TableHead>Δ Peso</TableHead>
                <TableHead>Antigüedad</TableHead>
                <TableHead>Adher.</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patientList.map((p, i) => {
                const demo = formatDemographics(p.gender, p.birth_date);
                const lastMed = lastMedByPatient.get(p.id);
                const firstMed = firstMedByPatient.get(p.id);
                const adh = adherenceByPatient.get(p.id) ?? null;
                const weightDelta = computeWeightDelta(firstMed, lastMed);
                const ageDays = daysSince(p.created_at);
                const needsContact =
                  p.active &&
                  isStaleContact(p.last_contacted_at, p.created_at);
                const status = derivePatientStatus({
                  active: p.active,
                  hasMeasurement: Boolean(lastMed),
                  adherence: adh,
                });
                return (
                  <TableRow
                    key={p.id}
                    className={cn(i < 12 && "kc-enter-item")}
                    style={{ "--kc-i": i < 12 ? i : 0 } as React.CSSProperties}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/dashboard/patients/${p.id}`}
                          className="text-ink hover:text-accent"
                        >
                          {p.full_name}
                        </Link>
                        {demo ? (
                          <span className="font-mono text-[10px] font-normal text-ink-faint">
                            {demo}
                          </span>
                        ) : null}
                        {(unreadByPatient.get(p.id) ?? 0) > 0 ? (
                          <Link
                            href={`/dashboard/patients/${p.id}`}
                            title="Mensajes sin leer"
                            className="inline-flex min-w-[1.1rem] items-center justify-center gap-0.5 rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-white"
                          >
                            {unreadByPatient.get(p.id)}
                          </Link>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-ink-muted">
                      {p.whatsapp_number ?? p.phone ?? p.email ?? "—"}
                    </TableCell>
                    <TableCell className="text-ink-muted">
                      {goalsByPatient.get(p.id)?.[0] ?? formatGoal(p.goal)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(tagsByPatient.get(p.id) ?? []).map((t) => (
                          <span
                            key={t.id}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                            style={{
                              background: `${t.color ?? "#1F4E3D"}1f`,
                              color: t.color ?? "#1F4E3D",
                            }}
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-ink-muted">
                      {lastMed ? (
                        <>
                          {formatShortDate(lastMed.measured_at)}
                          {lastMed.weight_kg != null
                            ? ` · ${lastMed.weight_kg}kg`
                            : ""}
                        </>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      {weightDelta == null ? (
                        <span className="font-mono text-xs text-ink-faint">—</span>
                      ) : (
                        <span
                          className="font-mono text-xs font-semibold"
                          style={{
                            color: weightDelta < 0 ? "#1F4E3D" : "#B3261E",
                          }}
                        >
                          {weightDelta < 0 ? "-" : "+"}
                          {Math.abs(weightDelta).toFixed(1)} kg
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-ink-muted">
                      {ageDays != null ? `${ageDays} días` : "—"}
                    </TableCell>
                    <TableCell>
                      {adh == null ? (
                        <span className="font-mono text-xs text-ink-faint">—</span>
                      ) : (
                        <span
                          className="font-mono text-xs font-semibold"
                          style={{ color: adherenceColor(adh) }}
                        >
                          {adh}%
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.08em]"
                          style={{
                            background: status.bg,
                            color: status.fg,
                          }}
                        >
                          {status.label}
                        </span>
                        {needsContact ? (
                          <span
                            className="inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase leading-none tracking-[0.08em]"
                            style={{
                              background: "var(--bg-soft)",
                              color: "var(--fg-muted)",
                            }}
                          >
                            Sin contactar +30d
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <PatientRowActions
                        email={p.email}
                        whatsapp={p.whatsapp_number ?? p.phone}
                        fullName={p.full_name}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
  });
}

// "F · 31a" / "M · 26a" / solo edad o solo género si falta el otro dato.
function formatDemographics(
  gender: string | null,
  birthDate: string | null,
): string | null {
  const g = genderInitial(gender);
  const age = ageFromBirthDate(birthDate);
  const parts: string[] = [];
  if (g) parts.push(g);
  if (age != null) parts.push(`${age}a`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function genderInitial(gender: string | null): string | null {
  if (!gender) return null;
  const g = gender.trim().toLowerCase();
  if (g.startsWith("f") || g === "mujer" || g === "femenino") return "F";
  if (g.startsWith("m") || g === "hombre" || g === "masculino") return "M";
  return null;
}

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const m = now.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

// Delta de peso = peso actual (última medición) − peso inicial (más antigua).
// Devuelve null si no hay 2 mediciones distintas o falta algún peso.
function computeWeightDelta(
  first: { measured_at: string; weight_kg: number | null } | undefined,
  last: { measured_at: string; weight_kg: number | null } | undefined,
): number | null {
  if (!first || !last) return null;
  if (first.weight_kg == null || last.weight_kg == null) return null;
  if (first.measured_at === last.measured_at) return null;
  return last.weight_kg - first.weight_kg;
}

// Días transcurridos desde el alta del paciente (created_at).
function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}

// true si el paciente no fue contactado nunca o hace más de 30 días.
// "Sin contactar +30d" (B2): el paciente lleva más de 30 días sin contacto. Si
// nunca se le contactó, se usa la fecha de alta como referencia — así el badge
// NO aparece en pacientes recién creados (antes se disparaba de inmediato al
// tener last_contacted_at null aunque el paciente fuera de hace 9 días).
function isStaleContact(
  lastContactedAt: string | null,
  createdAt: string | null,
): boolean {
  const baseline = lastContactedAt ?? createdAt;
  if (!baseline) return false;
  const t = new Date(baseline).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t > 30 * 86400000;
}

function adherenceColor(pct: number): string {
  if (pct < 40) return "#B3261E"; // rojo
  if (pct < 70) return "var(--warn)"; // ámbar
  return "#1F4E3D"; // verde
}

type PatientStatus = { label: string; bg: string; fg: string };

// Estado derivado de datos existentes (sin schema nuevo): paciente archivado →
// "Archivado"; sin medición aún → "Nueva" (ámbar suave); con adherencia baja →
// "Riesgo"/"Revisar"; en otro caso "En plan".
function derivePatientStatus({
  active,
  hasMeasurement,
  adherence,
}: {
  active: boolean;
  hasMeasurement: boolean;
  adherence: number | null;
}): PatientStatus {
  if (!active) {
    return { label: "Archivado", bg: "var(--bg-soft)", fg: "var(--fg-muted)" };
  }
  if (!hasMeasurement) {
    return { label: "Nueva", bg: "#F5E8C8", fg: "#6B4D0F" };
  }
  // Sin data de adherencia (sin registros): badge neutro, no "En plan" verde
  // (que insinuaría buena adherencia inexistente) ni "Riesgo" rojo (B3).
  if (adherence == null) {
    return { label: "Sin data", bg: "var(--surface-soft)", fg: "var(--ink-faint)" };
  }
  if (adherence < 40) {
    return { label: "Riesgo", bg: "rgba(179,38,30,0.12)", fg: "#B3261E" };
  }
  if (adherence < 70) {
    return { label: "Revisar", bg: "var(--warn-tint)", fg: "var(--warn-ink)" };
  }
  return { label: "En plan", bg: "rgba(31,78,61,0.1)", fg: "#1F4E3D" };
}

// Construye el href del toggle de estado conservando los demás filtros.
function buildEstadoHref(
  estado: string,
  q: string,
  goal: string,
  tag: string,
  deportista: boolean,
): string {
  const params = new URLSearchParams();
  params.set("estado", estado);
  if (q) params.set("q", q);
  if (goal) params.set("goal", goal);
  if (tag) params.set("tag", tag);
  if (deportista) params.set("deportista", "1");
  return `/dashboard/patients?${params.toString()}`;
}
