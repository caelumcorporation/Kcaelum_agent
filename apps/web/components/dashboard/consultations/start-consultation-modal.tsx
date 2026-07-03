"use client";

import { useState } from "react";
import { Play, X, Video, Building2, Home, FileEdit } from "lucide-react";

import { startConsultation } from "@/app/(dashboard)/dashboard/consultations/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ConsultType = "virtual" | "presencial" | "domicilio" | "cuestionario";

const types: {
  key: ConsultType;
  label: string;
  desc: string;
  icon: typeof Video;
  badge?: string;
}[] = [
  {
    key: "virtual",
    label: "Virtual",
    desc: "Videollamada con app vinculada",
    icon: Video,
  },
  {
    key: "presencial",
    label: "Presencial",
    desc: "En sede",
    icon: Building2,
  },
  {
    key: "domicilio",
    label: "Domicilio",
    desc: "Visita al paciente",
    icon: Home,
  },
  {
    key: "cuestionario",
    label: "Por cuestionario",
    desc: "Asincrónica",
    icon: FileEdit,
    badge: "Nuevo",
  },
];

export function StartConsultationModal({
  patientId,
  patientName,
  defaultVideoApp = "meet",
  defaultAddress,
}: {
  patientId: string;
  patientName: string;
  defaultVideoApp?: string;
  defaultAddress?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ConsultType>("virtual");
  const [videoApp, setVideoApp] = useState<string>(defaultVideoApp);

  return (
    <>
      <Button variant="primary" size="sm" onClick={() => setOpen(true)}>
        <Play aria-hidden="true" />
        Iniciar consulta
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_30px_80px_-12px_rgba(26,23,20,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <p className="kc-eyebrow mb-1">Iniciar consulta</p>
                <h2 className="font-display-sans text-lg font-semibold tracking-tight text-ink">
                  {patientName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-soft hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-5" />
              </button>
            </div>

            <form
              action={startConsultation.bind(null, patientId)}
              className="px-6 py-5"
            >
              <input type="hidden" name="type" value={type} />

              <div className="grid grid-cols-2 gap-2.5">
                {types.map((t) => {
                  const Icon = t.icon;
                  const selected = type === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setType(t.key)}
                      className={cn(
                        "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-colors",
                        selected
                          ? "border-accent bg-accent-glow"
                          : "border-border bg-surface hover:border-ink-faint",
                      )}
                    >
                      <span className="flex w-full items-center justify-between">
                        <Icon
                          className={cn(
                            "size-5",
                            selected ? "text-accent" : "text-ink-muted",
                          )}
                          aria-hidden="true"
                        />
                        {t.badge ? (
                          <Badge variant="solid" size="sm">
                            {t.badge}
                          </Badge>
                        ) : null}
                      </span>
                      <span className="text-sm font-medium text-ink">
                        {t.label}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
                        {t.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Form contextual según tipo */}
              <div className="mt-5 space-y-3">
                {type === "virtual" ? (
                  <div>
                    <label className="kc-eyebrow mb-1.5 block">
                      App de videollamada
                    </label>
                    <Select
                      name="video_app"
                      value={videoApp}
                      onChange={(e) => setVideoApp(e.target.value)}
                    >
                      <option value="meet">Google Meet</option>
                      <option value="zoom">Zoom</option>
                      <option value="whereby">Whereby</option>
                      <option value="jitsi">Jitsi</option>
                    </Select>
                    {videoApp === "meet" ? (
                      <p className="mt-1.5 text-xs text-ink-muted">
                        Se generará un enlace de Google Meet automáticamente si
                        tienes Google Calendar vinculado.
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-accent">
                        El link se genera al iniciar y se envía por WhatsApp.
                      </p>
                    )}
                  </div>
                ) : null}

                {type === "presencial" ? (
                  <p className="rounded-lg border border-border bg-surface-soft px-3 py-2.5 text-xs text-ink-muted">
                    Se registrará en tu sede principal. Podrás configurar varias
                    sedes en Configuración → Sedes.
                  </p>
                ) : null}

                {type === "domicilio" ? (
                  <div>
                    <label className="kc-eyebrow mb-1.5 block">
                      Dirección de la visita
                    </label>
                    <Textarea
                      name="domicile_address"
                      rows={2}
                      defaultValue={defaultAddress ?? ""}
                      placeholder="Av. ejemplo 123, distrito"
                    />
                  </div>
                ) : null}

                {type === "cuestionario" ? (
                  <p className="rounded-lg border border-border bg-surface-soft px-3 py-2.5 text-xs text-ink-muted">
                    Consulta asincrónica: el paciente responde un cuestionario
                    por link. Configura plantillas en Configuración →
                    Plantillas de cuestionario.
                  </p>
                ) : null}

                <div>
                  <label className="kc-eyebrow mb-1.5 block">
                    Notas previas (opcional)
                  </label>
                  <Textarea
                    name="internal_notes"
                    rows={2}
                    placeholder="Contexto para esta consulta…"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                >
                  Cancelar
                </button>
                <Button type="submit" variant="primary" size="sm">
                  Comenzar consulta →
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
