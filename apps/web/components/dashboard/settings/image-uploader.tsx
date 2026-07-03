"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Loader2, UploadCloud } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

const BUCKET = "branding";
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ACCEPTED = ["image/png", "image/jpeg", "image/svg+xml"];
const ACCEPT_ATTR = "image/png,image/jpeg,image/svg+xml";

// Iniciales para el badge de la vista previa (mismo gradiente del mockup).
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "··";
  if (parts.length === 1) return (parts[0]!.slice(0, 2) || "··").toUpperCase();
  return ((parts[0]![0] ?? "") + (parts[1]![0] ?? "")).toUpperCase();
}

// Zona drag&drop que sube una imagen al bucket `branding` de Supabase Storage
// y escribe la URL pública resultante en el input oculto indicado. Valida
// formato (PNG/JPG/SVG) y tamaño (máx 2MB); recomienda 512×512. Muestra la
// imagen Actual vs la Nueva recién subida, con un badge de iniciales de marca
// como placeholder cuando aún no hay logo.
export function ImageUploader({
  targetInputId,
  kind,
  currentUrl,
  brandName = "",
}: {
  targetInputId: string;
  kind: "logo" | "photo";
  currentUrl?: string;
  brandName?: string;
}) {
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newUrl, setNewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const isLogo = kind === "logo";
  const badge = initials(brandName);

  async function handleFile(file: File) {
    setError(null);

    if (!ACCEPTED.includes(file.type)) {
      setError("Formato no válido. Usa PNG, JPG o SVG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`El archivo pesa ${mb} MB. El máximo es 2 MB.`);
      return;
    }

    setBusy(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Sesión expirada. Vuelve a iniciar sesión.");
        return;
      }
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${user.id}/${kind}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          upsert: true,
          cacheControl: "3600",
          contentType: file.type,
        });
      if (upErr) {
        setError(
          `No se pudo subir. Verifica que el bucket "${BUCKET}" exista y sea público.`,
        );
        return;
      }
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      const publicUrl = data.publicUrl;
      const input = document.getElementById(
        targetInputId,
      ) as HTMLInputElement | null;
      if (input) input.value = publicUrl;
      setNewUrl(publicUrl);
    } finally {
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    // Permite re-seleccionar el mismo archivo si hubo error.
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  return (
    <div className="mt-2 space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={onPick}
        className="hidden"
      />

      {/* Zona drag&drop */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        aria-busy={busy}
        className={[
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed px-6 py-7 text-center transition-colors",
          dragging
            ? "border-accent bg-accent-glow"
            : "border-accent/60 bg-accent/[0.04] hover:border-accent",
        ].join(" ")}
      >
        {busy ? (
          <Loader2 className="mb-2 size-5 animate-spin text-accent" aria-hidden="true" />
        ) : (
          <UploadCloud className="mb-2 size-5 text-accent" aria-hidden="true" />
        )}
        <span className="text-sm font-medium text-ink">
          {busy
            ? "Subiendo…"
            : dragging
              ? `Suelta tu ${isLogo ? "logo" : "foto"} aquí`
              : `Arrastra tu ${isLogo ? "logo" : "foto"} o haz clic`}
        </span>
        <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
          PNG · JPG · SVG · máx 2MB · 512×512
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="font-mono text-[11px] leading-relaxed text-destructive"
        >
          {error}
        </p>
      ) : null}

      {/* Vista previa: Actual vs Nuevo */}
      <div className="grid grid-cols-2 gap-3">
        <PreviewCard
          caption="Actual"
          url={currentUrl}
          badge={badge}
          rounded={isLogo}
        />
        <PreviewCard
          caption="Nuevo"
          url={newUrl ?? undefined}
          badge={badge}
          rounded={isLogo}
          highlight={Boolean(newUrl)}
        />
      </div>

      {newUrl ? (
        <p className="font-mono text-[10px] text-accent">
          Subido. Guarda los cambios para aplicarlo.
        </p>
      ) : null}
    </div>
  );
}

function PreviewCard({
  caption,
  url,
  badge,
  rounded,
  highlight = false,
}: {
  caption: string;
  url: string | undefined;
  badge: string;
  rounded: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={[
        "flex items-center gap-3 rounded-xl border bg-surface p-3",
        highlight ? "border-accent" : "border-border",
      ].join(" ")}
    >
      {url ? (
        <span
          className={[
            "relative size-9 flex-none overflow-hidden bg-surface-soft",
            rounded ? "rounded-[10px]" : "rounded-xl",
          ].join(" ")}
        >
          <Image
            src={url}
            alt={`${caption} ${rounded ? "logo" : "foto"}`}
            fill
            sizes="36px"
            unoptimized
            className="object-cover"
          />
        </span>
      ) : (
        <span
          className={[
            "grid size-9 flex-none place-items-center font-display text-[13px] font-extrabold uppercase text-white",
            rounded ? "rounded-[10px]" : "rounded-xl",
          ].join(" ")}
          style={{
            background: "linear-gradient(150deg, #1F4E3D, #2A6B53)",
          }}
          aria-hidden="true"
        >
          {badge}
        </span>
      )}
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
        {caption}
      </span>
    </div>
  );
}
