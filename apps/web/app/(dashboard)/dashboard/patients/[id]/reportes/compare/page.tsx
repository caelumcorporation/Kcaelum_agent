import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { Select } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/server";
import {
  FOTO_LABEL,
  bandaIcc,
  bandaIct,
  bandaImc,
  icc,
  ict,
  imc,
  label,
  pesoPromedio,
  toNum,
} from "@/lib/reportes/display";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ a?: string; b?: string }>;

type ReporteFull = Record<string, unknown> & {
  id: string;
  fecha_reporte: string;
  semana_plan: number | null;
  tipo: string;
};

function fmtFecha(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function CompareReportesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("id, full_name, gender, height_cm")
    .eq("id", id)
    .maybeSingle();
  if (!patient) notFound();
  const heightCm = patient.height_cm != null ? Number(patient.height_cm) : null;

  const { data: reportesRaw } = await supabase
    .from("reportes_semanales")
    .select("*")
    .eq("patient_id", id)
    .order("fecha_reporte", { ascending: false })
    .limit(60);
  const reportes = (reportesRaw ?? []) as ReporteFull[];

  if (reportes.length < 2) {
    return (
      <div className="space-y-6">
        <BackLink id={id} />
        <PageHeader eyebrow="Comparar reportes" title={patient.full_name} />
        <div className="rounded-xl border border-dashed border-border bg-surface-soft p-10 text-center text-sm text-ink-muted">
          Necesitas al menos dos reportes para comparar.
        </div>
      </div>
    );
  }

  // Default: B = más reciente (reportes[0]), A = el anterior (reportes[1]).
  const idA = sp.a ?? reportes[1]!.id;
  const idB = sp.b ?? reportes[0]!.id;
  const repA = reportes.find((r) => r.id === idA) ?? reportes[1]!;
  const repB = reportes.find((r) => r.id === idB) ?? reportes[0]!;

  // Firmar fotos de ambos reportes.
  const { data: fotosRows } = await supabase
    .from("reportes_fotos")
    .select("reporte_id, tipo, storage_path")
    .in("reporte_id", [repA.id, repB.id]);
  const fotos = fotosRows ?? [];
  const fotosByReporte: Record<string, Record<string, string>> = {};
  if (fotos.length > 0) {
    const paths = fotos.map((f) => f.storage_path as string);
    const { data: signed } = await supabase.storage
      .from("reportes-fotos")
      .createSignedUrls(paths, 3600);
    const urlByPath = new Map<string, string>();
    for (const s of signed ?? []) {
      if (s.signedUrl && s.path) urlByPath.set(s.path, s.signedUrl);
    }
    for (const f of fotos) {
      const url = urlByPath.get(f.storage_path as string);
      if (!url) continue;
      const rid = f.reporte_id as string;
      (fotosByReporte[rid] ??= {})[f.tipo as string] = url;
    }
  }

  const deltas = buildDeltas(repA, repB, heightCm, patient.gender);

  return (
    <div className="space-y-6">
      <BackLink id={id} />
      <PageHeader
        eyebrow="Comparar reportes"
        title={patient.full_name}
        sub="Variación entre dos reportes. Sin diagnóstico clínico: la lectura es tuya."
      />

      {/* Selectores */}
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4"
      >
        <Selector
          name="a"
          labelText="Reporte A (antes)"
          reportes={reportes}
          value={repA.id}
        />
        <Selector
          name="b"
          labelText="Reporte B (después)"
          reportes={reportes}
          value={repB.id}
        />
        <button
          type="submit"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Comparar
        </button>
      </form>

      {/* Fotos emparejadas por ángulo */}
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="kc-eyebrow mb-4">Fotos por ángulo</h2>
        <div className="space-y-4">
          {(["frente", "perfil", "espalda"] as const).map((t) => {
            const ua = fotosByReporte[repA.id]?.[t];
            const ub = fotosByReporte[repB.id]?.[t];
            if (!ua && !ub) return null;
            return (
              <div key={t}>
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                  {FOTO_LABEL[t]}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <FotoCell url={ua} caption={`A · sem ${repA.semana_plan ?? "—"}`} />
                  <FotoCell url={ub} caption={`B · sem ${repB.semana_plan ?? "—"}`} />
                </div>
              </div>
            );
          })}
          {fotos.length === 0 ? (
            <p className="text-sm text-ink-muted">Sin fotos en estos reportes.</p>
          ) : null}
        </div>
      </section>

      {/* Tabla de deltas */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-3">
          <h2 className="kc-eyebrow">Variación de métricas</h2>
          <p className="mt-1 text-xs text-ink-muted">
            A: {fmtFecha(repA.fecha_reporte)} (sem {repA.semana_plan ?? "—"}) ·
            B: {fmtFecha(repB.fecha_reporte)} (sem {repB.semana_plan ?? "—"})
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              <th className="px-5 py-2">Métrica</th>
              <th className="px-3 py-2 text-right">A</th>
              <th className="px-3 py-2 text-right">B</th>
              <th className="px-5 py-2 text-right">Δ</th>
            </tr>
          </thead>
          <tbody>
            {deltas.map((d) => (
              <tr key={d.label} className="border-b border-border/60 last:border-0">
                <td className="px-5 py-2.5 text-ink">{d.label}</td>
                <td className="px-3 py-2.5 text-right font-mono text-ink-muted">
                  {d.a}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-ink-muted">
                  {d.b}
                </td>
                <td
                  className="px-5 py-2.5 text-right font-mono font-medium"
                  style={{ color: d.color }}
                >
                  {d.delta}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="text-[11px] leading-relaxed text-ink-faint">
        Índices de referencia poblacional (OMS, ISAK). No constituyen
        diagnóstico. ICC y ICT más bajos suelen ser favorables en pérdida de
        grasa; la interpretación clínica corresponde al profesional.
      </p>
    </div>
  );
}

type DeltaRow = { label: string; a: string; b: string; delta: string; color: string };

function buildDeltas(
  a: ReporteFull,
  b: ReporteFull,
  heightCm: number | null,
  gender: string | null,
): DeltaRow[] {
  const FAV = "#1F4E3D"; // favorable (verde)
  const ADV = "#B08D2E"; // desfavorable (ámbar único v8 · token --warn)
  const NEU = "var(--ink-muted, #6b7280)";

  const promA = pesoPromedio(toNum(a.peso_min), toNum(a.peso_max));
  const promB = pesoPromedio(toNum(b.peso_min), toNum(b.peso_max));

  // Para medidas/peso: bajar = favorable (color verde) en contexto pérdida.
  const numericRow = (
    labelText: string,
    va: number | null,
    vb: number | null,
    unit: string,
    lowerIsBetter = true,
  ): DeltaRow => {
    if (va == null || vb == null) {
      return {
        label: labelText,
        a: va != null ? `${va}${unit}` : "—",
        b: vb != null ? `${vb}${unit}` : "—",
        delta: "—",
        color: NEU,
      };
    }
    const diff = Math.round((vb - va) * 100) / 100;
    const color =
      diff === 0 ? NEU : (diff < 0) === lowerIsBetter ? FAV : ADV;
    const sign = diff > 0 ? "+" : "";
    return {
      label: labelText,
      a: `${va}${unit}`,
      b: `${vb}${unit}`,
      delta: `${sign}${diff}${unit}`,
      color,
    };
  };

  const rows: DeltaRow[] = [
    numericRow("Peso promedio", promA, promB, " kg"),
    numericRow("Peso mínimo", toNum(a.peso_min), toNum(b.peso_min), " kg"),
    numericRow("Peso máximo", toNum(a.peso_max), toNum(b.peso_max), " kg"),
    numericRow("Cintura", toNum(a.cintura), toNum(b.cintura), " cm"),
    numericRow("Cadera", toNum(a.cadera), toNum(b.cadera), " cm"),
    numericRow("Brazo relajado", toNum(a.brazo_relajado), toNum(b.brazo_relajado), " cm"),
    numericRow("Brazo contraído", toNum(a.brazo_contraido), toNum(b.brazo_contraido), " cm"),
    numericRow("Muslo", toNum(a.muslo), toNum(b.muslo), " cm"),
  ];

  // Índices derivados.
  const iccA = icc(toNum(a.cintura), toNum(a.cadera));
  const iccB = icc(toNum(b.cintura), toNum(b.cadera));
  rows.push(indexRow("ICC (cintura/cadera)", iccA, iccB, bandaIcc(iccB, gender)));

  const ictA = ict(toNum(a.cintura), heightCm);
  const ictB = ict(toNum(b.cintura), heightCm);
  rows.push(indexRow("ICT (cintura/talla)", ictA, ictB, bandaIct(ictB)));

  const imcA = imc(promA, heightCm);
  const imcB = imc(promB, heightCm);
  rows.push(indexRow("IMC", imcA, imcB, bandaImc(imcB)));

  // De completo: agua, sueño + cualitativos.
  rows.push(numericRow("Agua", toNum(a.agua), toNum(b.agua), " L", false));
  rows.push(numericRow("Horas de sueño", toNum(a.horas_sueno), toNum(b.horas_sueno), " h", false));

  const cualitativos: [string, string][] = [
    ["Energía", "energia"],
    ["Motivación", "motivacion"],
    ["Relación con comida", "relacion_comida"],
    ["Calidad de sueño", "calidad_sueno"],
    ["Estrés", "estres"],
  ];
  for (const [labelText, key] of cualitativos) {
    const va = a[key] as string | null;
    const vb = b[key] as string | null;
    if (va == null && vb == null) continue;
    rows.push({
      label: labelText,
      a: label(key, va),
      b: label(key, vb),
      delta: va !== vb ? "cambió" : "=",
      color: va !== vb ? "#1F4E3D" : NEU,
    });
  }

  return rows;
}

function indexRow(
  labelText: string,
  va: number | null,
  vb: number | null,
  banda: "normal" | "vigilancia" | "riesgo" | null,
): DeltaRow {
  const colorBanda =
    banda === "normal"
      ? "#1F4E3D"
      : banda === "vigilancia"
        ? "#B08D2E"
        : banda === "riesgo"
          ? "#B91C1C"
          : "var(--ink-muted, #6b7280)";
  if (va == null || vb == null) {
    return {
      label: labelText,
      a: va != null ? va.toFixed(2) : "—",
      b: vb != null ? vb.toFixed(2) : "—",
      delta: "—",
      color: "var(--ink-muted, #6b7280)",
    };
  }
  const diff = Math.round((vb - va) * 1000) / 1000;
  const sign = diff > 0 ? "+" : "";
  return {
    label: labelText,
    a: va.toFixed(2),
    b: vb.toFixed(2),
    delta: `${sign}${diff}`,
    color: colorBanda,
  };
}

function Selector({
  name,
  labelText,
  reportes,
  value,
}: {
  name: string;
  labelText: string;
  reportes: ReporteFull[];
  value: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        {labelText}
      </span>
      <Select name={name} defaultValue={value}>
        {reportes.map((r) => (
          <option key={r.id} value={r.id}>
            Semana {r.semana_plan ?? "—"} · {fmtFecha(r.fecha_reporte)}
          </option>
        ))}
      </Select>
    </label>
  );
}

function FotoCell({ url, caption }: { url: string | undefined; caption: string }) {
  return (
    <div>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={caption}
            className="aspect-[3/4] w-full rounded-lg border border-border object-cover"
          />
        </a>
      ) : (
        <div className="grid aspect-[3/4] w-full place-items-center rounded-lg border border-dashed border-border bg-surface-soft text-xs text-ink-faint">
          sin foto
        </div>
      )}
      <span className="mt-1 block text-center font-mono text-[10px] text-ink-faint">
        {caption}
      </span>
    </div>
  );
}

function BackLink({ id }: { id: string }) {
  return (
    <Link
      href={`/dashboard/patients/${id}`}
      className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Volver a la ficha
    </Link>
  );
}
