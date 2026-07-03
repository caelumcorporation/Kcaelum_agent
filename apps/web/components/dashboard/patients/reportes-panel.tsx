"use client";

import { useState } from "react";
import Link from "next/link";
import { GitCompareArrows, ImageIcon, X } from "lucide-react";

import {
  FOTO_LABEL,
  icc,
  ict,
  imc,
  label,
  pesoPromedio,
} from "@/lib/reportes/display";

export type ReporteRow = {
  id: string;
  fecha_reporte: string;
  semana_plan: number | null;
  tipo: string;
  peso_min: number | null;
  peso_max: number | null;
  frecuencia_pesaje: string | null;
  peso_comentario: string | null;
  cintura: number | null;
  cadera: number | null;
  brazo_relajado: number | null;
  brazo_contraido: number | null;
  muslo: number | null;
  periodo: string | null;
  periodo_comentario: string | null;
  hambre: string | null;
  hambre_detalle: string | null;
  relacion_comida: string | null;
  relacion_comida_comentario: string | null;
  energia: string | null;
  energia_comentario: string | null;
  motivacion: string | null;
  motivacion_comentario: string | null;
  precision_dieta: string | null;
  precision_comentario: string | null;
  horarios: string | null;
  horarios_comentario: string | null;
  digestivo: string | null;
  digestivo_comentario: string | null;
  adaptacion: string | null;
  adaptacion_comentario: string | null;
  agua: number | null;
  alimentos: string | null;
  extra: string | null;
  horas_sueno: number | null;
  calidad_sueno: string | null;
  calidad_sueno_comentario: string | null;
  estres: string | null;
  estres_comentario: string | null;
};

type Props = {
  patientId: string;
  gender: string | null;
  heightCm: number | null;
  reportes: ReporteRow[];
  // Mapa reporteId → { tipo de foto → signed URL }.
  fotosByReporte: Record<string, Record<string, string>>;
};

function fmtFecha(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ReportesPanel({
  patientId,
  gender,
  heightCm,
  reportes,
  fotosByReporte,
}: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const abierto = reportes.find((r) => r.id === openId) ?? null;

  if (reportes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface-soft p-10 text-center">
        <ImageIcon className="mx-auto size-7 text-ink-faint" aria-hidden="true" />
        <p className="kc-eyebrow mt-3">Reportes semanales</p>
        <p className="mt-1 text-sm text-ink-muted">
          Aún no recibiste reportes de este paciente. Aparecerán aquí cuando
          envíe su primer reporte semanal desde su portal o WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="kc-eyebrow">Reportes semanales</h2>
        {reportes.length >= 2 ? (
          <Link
            href={`/dashboard/patients/${patientId}/reportes/compare`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3 py-2 text-sm font-medium text-ink hover:border-foreground"
          >
            <GitCompareArrows className="size-4" aria-hidden="true" />
            Comparar
          </Link>
        ) : null}
      </div>

      <ul className="space-y-2">
        {reportes.map((r) => {
          const prom = pesoPromedio(r.peso_min, r.peso_max);
          const nFotos = Object.keys(fotosByReporte[r.id] ?? {}).length;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setOpenId(r.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-left transition hover:border-foreground"
              >
                <div>
                  <p className="font-display-sans text-base font-semibold text-ink">
                    Semana {r.semana_plan ?? "—"}
                    <span className="ml-2 font-mono text-[11px] font-normal text-ink-muted">
                      {fmtFecha(r.fecha_reporte)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {label("tipo", r.tipo)}
                    {prom != null ? ` · ${prom} kg` : ""}
                    {r.cintura != null ? ` · cintura ${r.cintura} cm` : ""}
                    {nFotos > 0 ? ` · ${nFotos} fotos` : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-ink-faint">Ver</span>
              </button>
            </li>
          );
        })}
      </ul>

      {abierto ? (
        <DetalleModal
          reporte={abierto}
          gender={gender}
          heightCm={heightCm}
          fotos={fotosByReporte[abierto.id] ?? {}}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </div>
  );
}

function DetalleModal({
  reporte: r,
  gender,
  heightCm,
  fotos,
  onClose,
}: {
  reporte: ReporteRow;
  gender: string | null;
  heightCm: number | null;
  fotos: Record<string, string>;
  onClose: () => void;
}) {
  const prom = pesoPromedio(r.peso_min, r.peso_max);
  const iccV = icc(r.cintura, r.cadera);
  const ictV = ict(r.cintura, heightCm);
  const imcV = imc(prom, heightCm);
  const esCompleto = r.tipo === "completo";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-2xl rounded-xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <p className="kc-eyebrow">Reporte · Semana {r.semana_plan ?? "—"}</p>
            <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
              {fmtFecha(r.fecha_reporte)} · {label("tipo", r.tipo)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-ink-muted hover:bg-surface-soft hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Fotos */}
        {Object.keys(fotos).length > 0 ? (
          <div className="mb-5 grid grid-cols-3 gap-2">
            {(["frente", "perfil", "espalda"] as const).map((t) =>
              fotos[t] ? (
                <a key={t} href={fotos[t]} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotos[t]}
                    alt={FOTO_LABEL[t]}
                    className="aspect-[3/4] w-full rounded-lg border border-border object-cover"
                  />
                  <span className="mt-1 block text-center font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                    {FOTO_LABEL[t]}
                  </span>
                </a>
              ) : null,
            )}
          </div>
        ) : null}

        {/* Medidas + índices */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric label="Peso (prom.)" value={prom != null ? `${prom} kg` : "—"} />
          <Metric
            label="Rango peso"
            value={
              r.peso_min != null || r.peso_max != null
                ? `${r.peso_min ?? "—"} – ${r.peso_max ?? "—"}`
                : "—"
            }
          />
          <Metric label="Pesaje" value={label("frecuencia_pesaje", r.frecuencia_pesaje)} />
          <Metric label="Cintura" value={r.cintura != null ? `${r.cintura} cm` : "—"} />
          <Metric label="Cadera" value={r.cadera != null ? `${r.cadera} cm` : "—"} />
          <Metric label="Muslo" value={r.muslo != null ? `${r.muslo} cm` : "—"} />
          <Metric label="Brazo relaj." value={r.brazo_relajado != null ? `${r.brazo_relajado} cm` : "—"} />
          <Metric label="Brazo contr." value={r.brazo_contraido != null ? `${r.brazo_contraido} cm` : "—"} />
          <Metric label="ICC" value={iccV != null ? iccV.toFixed(2) : "—"} />
          <Metric label="ICT" value={ictV != null ? ictV.toFixed(2) : "—"} />
          <Metric label="IMC" value={imcV != null ? imcV.toFixed(1) : "—"} />
        </div>

        {gender === "female" && r.periodo ? (
          <Comentario titulo="Período" valor={label("periodo", r.periodo)} extra={r.periodo_comentario} />
        ) : null}
        {r.peso_comentario ? (
          <Comentario titulo="Comentario de peso" valor="" extra={r.peso_comentario} />
        ) : null}

        {/* Bloque completo */}
        {esCompleto ? (
          <div className="mt-5 space-y-2 border-t border-border pt-4">
            <h3 className="kc-eyebrow mb-2">Alimentación, ánimo y descanso</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Metric label="Hambre" value={label("hambre", r.hambre)} />
              <Metric label="Relación comida" value={label("relacion_comida", r.relacion_comida)} />
              <Metric label="Energía" value={label("energia", r.energia)} />
              <Metric label="Motivación" value={label("motivacion", r.motivacion)} />
              <Metric label="Precisión" value={label("precision_dieta", r.precision_dieta)} />
              <Metric label="Horarios" value={label("horarios", r.horarios)} />
              <Metric label="Adaptación" value={label("adaptacion", r.adaptacion)} />
              <Metric label="Digestión" value={label("digestivo", r.digestivo)} />
              <Metric label="Agua" value={r.agua != null ? `${r.agua} L` : "—"} />
              <Metric label="Sueño" value={r.horas_sueno != null ? `${r.horas_sueno} h` : "—"} />
              <Metric label="Calidad sueño" value={label("calidad_sueno", r.calidad_sueno)} />
              <Metric label="Estrés" value={label("estres", r.estres)} />
            </div>
            {r.alimentos ? (
              <Comentario titulo="Alimentos a ajustar" valor="" extra={r.alimentos} />
            ) : null}
            {r.extra ? (
              <Comentario titulo="Comentario libre" valor="" extra={r.extra} />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Metric({ label: l, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-soft p-2.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
        {l}
      </p>
      <p className="mt-0.5 text-sm font-medium text-ink">{value}</p>
    </div>
  );
}

function Comentario({
  titulo,
  valor,
  extra,
}: {
  titulo: string;
  valor: string;
  extra: string | null;
}) {
  if (!extra && !valor) return null;
  return (
    <div className="mt-3 rounded-lg bg-surface-soft p-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
        {titulo}
      </p>
      {valor ? <p className="mt-0.5 text-sm font-medium text-ink">{valor}</p> : null}
      {extra ? (
        <p className="mt-1 whitespace-pre-line text-sm text-ink">{extra}</p>
      ) : null}
    </div>
  );
}
