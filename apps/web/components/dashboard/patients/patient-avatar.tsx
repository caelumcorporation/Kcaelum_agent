"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Camera } from "lucide-react";

// Avatar del paciente con opción de cargar foto (Lote 2). Si hay foto la muestra
// (cuadrada, object-cover); si no, muestra las iniciales sobre el gradiente. El
// botón de cámara abre el selector de archivo y envía el form al server action
// (que procesa con sharp y redirige). El input se autoenvía al elegir archivo.

export function PatientAvatar({
  initials,
  avatarUrl,
  uploadAction,
}: {
  initials: string;
  avatarUrl: string | null;
  uploadAction: (formData: FormData) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  return (
    <form
      ref={formRef}
      action={async (fd) => {
        setUploading(true);
        await uploadAction(fd);
        setUploading(false);
      }}
      className="relative"
    >
      <span
        aria-hidden={avatarUrl ? undefined : "true"}
        className="relative grid size-[72px] select-none place-items-center overflow-hidden rounded-[22px] font-display text-[28px] font-extrabold text-white"
        style={{
          background: "linear-gradient(150deg,#1F4E3D,#2A6B53)",
          boxShadow: "0 8px 20px -6px rgba(31,78,61,.5)",
        }}
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={`Foto de ${initials}`}
            fill
            unoptimized
            sizes="72px"
            className="object-cover"
          />
        ) : (
          initials
        )}
        {uploading ? (
          <span className="absolute inset-0 grid place-items-center bg-black/40 text-[10px] font-medium">
            Subiendo…
          </span>
        ) : null}
      </span>

      {/* Botón de cámara */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-label={avatarUrl ? "Cambiar foto" : "Cargar foto"}
        title={avatarUrl ? "Cambiar foto" : "Cargar foto"}
        className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full border-2 border-surface bg-accent text-white shadow-sm transition-transform hover:scale-105 disabled:opacity-60"
      >
        <Camera className="size-3.5" aria-hidden="true" />
      </button>

      <input
        ref={inputRef}
        type="file"
        name="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={() => formRef.current?.requestSubmit()}
      />
    </form>
  );
}
