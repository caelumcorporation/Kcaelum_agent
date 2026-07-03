"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Trash2, Upload, X } from "lucide-react";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import {
  PhotoComparator,
  type ComparablePhoto,
} from "@/components/dashboard/patients/photo-comparator";

type GalleryImage = {
  id: string;
  url: string | null;
  tag: string | null;
  caption: string | null;
  takenAt: string | null;
  /** "gallery" (patient_images, editable) | "reporte" (foto de reporte, solo
   *  lectura). Default gallery. */
  source?: "gallery" | "reporte";
};

type Props = {
  patientId: string;
  images: GalleryImage[];
  uploadAction: (fd: FormData) => Promise<void>;
  deleteAction: (imageId: string) => void | Promise<void>;
};

const TAG_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "antes", label: "Antes" },
  { value: "despues", label: "Después" },
  { value: "progreso", label: "Progreso" },
  { value: "plato_comida", label: "Plato de comida" },
  { value: "documento", label: "Documento" },
  { value: "otro", label: "Otro" },
];

function tagLabel(tag: string | null): string {
  if (!tag) return "Sin etiqueta";
  return TAG_OPTIONS.find((t) => t.value === tag)?.label ?? tag;
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// Reduce cada foto en el cliente antes de subirla (Bug #19): las cámaras de
// celular generan 2-8 MB y el límite de transporte de Server Actions las
// rechazaba antes de llegar al servidor. Reescala a 2000px máx y reencoda a
// JPEG q0.85 (mismo objetivo que el sharp del server, pero sobre el hilo del
// navegador). `imageOrientation: "from-image"` respeta la rotación EXIF, que el
// reencode por canvas perdería. Si algo falla, devuelve el original.
const MAX_DIM = 2000;
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    let { width, height } = bitmap;
    if (width > MAX_DIM || height > MAX_DIM) {
      const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85),
    );
    if (!blob) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

export function GalleryView({ images, uploadAction, deleteAction }: Props) {
  const confirm = useConfirm();
  const { success } = useToast();
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Visor: índice de la imagen abierta (sobre la lista filtrada).
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  // Comparador evolución (slider antes/después) sobre las fotos filtradas.
  const [comparatorOpen, setComparatorOpen] = useState(false);

  const filtered = useMemo(() => {
    return images.filter((img) => {
      if (tagFilter && img.tag !== tagFilter) return false;
      if (fromDate || toDate) {
        if (!img.takenAt) return false;
        const taken = img.takenAt.slice(0, 10);
        if (fromDate && taken < fromDate) return false;
        if (toDate && taken > toDate) return false;
      }
      return true;
    });
  }, [images, tagFilter, fromDate, toDate]);

  // Etiquetas presentes en la galería para los chips de filtro.
  const presentTags = useMemo(() => {
    const set = new Set<string>();
    for (const img of images) if (img.tag) set.add(img.tag);
    return TAG_OPTIONS.filter((t) => set.has(t.value));
  }, [images]);

  async function handleSubmit(fd: FormData) {
    setUploading(true);
    try {
      // Comprime cada archivo en el cliente y reemplaza las entradas "file" del
      // FormData por sus versiones reducidas antes de enviarlo al server action.
      const files = fd
        .getAll("file")
        .filter((f): f is File => f instanceof File && f.size > 0);
      if (files.length > 0) {
        fd.delete("file");
        for (const f of files) {
          fd.append("file", await compressImage(f));
        }
      }
      await uploadAction(fd);
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (dropped.length === 0 || !fileInputRef.current) return;
    const dt = new DataTransfer();
    for (const f of dropped) dt.items.add(f);
    fileInputRef.current.files = dt.files;
  }

  const viewerImage =
    viewerIndex != null ? (filtered[viewerIndex] ?? null) : null;
  // Para comparar: la imagen actual y la siguiente visible.
  const compareNext =
    viewerIndex != null ? (filtered[viewerIndex + 1] ?? null) : null;

  // Fotos comparables (con URL) para el slider de evolución antes/después.
  const comparablePhotos: ComparablePhoto[] = useMemo(
    () =>
      filtered
        .filter((img): img is GalleryImage & { url: string } => Boolean(img.url))
        .map((img) => ({
          id: img.id,
          url: img.url,
          label: tagLabel(img.tag),
          date: formatDate(img.takenAt),
          sortKey: img.takenAt ?? "",
        })),
    [filtered],
  );

  return (
    <div className="space-y-5">
      {/* Zona de carga */}
      <form
        action={handleSubmit}
        className="rounded-xl border border-border bg-surface p-5"
      >
        <h2 className="kc-eyebrow mb-3">Subir imágenes</h2>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors " +
            (dragOver
              ? "border-[#1F4E3D] bg-accent-glow"
              : "border-border bg-surface-soft hover:border-[color:var(--border-strong)]")
          }
        >
          <Upload className="size-6 text-ink-faint" aria-hidden="true" />
          <span className="text-sm text-ink-muted">
            Arrastra imágenes aquí o haz clic para elegir
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wide text-ink-faint">
            JPEG · PNG · WEBP · varias a la vez
          </span>
          <input
            ref={fileInputRef}
            type="file"
            name="file"
            accept="image/*"
            multiple
            className="hidden"
          />
        </label>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="gallery-tag"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
            >
              Etiqueta
            </label>
            <select
              id="gallery-tag"
              name="tag"
              defaultValue="progreso"
              className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink"
            >
              {TAG_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="gallery-taken-at"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
            >
              Fecha de la foto
            </label>
            <input
              id="gallery-taken-at"
              type="date"
              name="taken_at"
              className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="gallery-caption"
              className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
            >
              Descripción
            </label>
            <input
              id="gallery-caption"
              type="text"
              name="caption"
              placeholder="Opcional"
              className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 text-sm text-ink"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1F4E3D] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Upload className="size-4" aria-hidden="true" />
            {uploading ? "Subiendo…" : "Subir"}
          </button>
        </div>
      </form>

      {/* Filtros */}
      {images.length > 0 ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTagFilter(null)}
              className={
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
                (tagFilter === null
                  ? "border-[#1F4E3D] bg-[#1F4E3D] text-white"
                  : "border-border bg-surface text-ink-muted hover:text-ink")
              }
            >
              Todas
            </button>
            {presentTags.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTagFilter(t.value)}
                className={
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
                  (tagFilter === t.value
                    ? "border-[#1F4E3D] bg-[#1F4E3D] text-white"
                    : "border-border bg-surface text-ink-muted hover:text-ink")
                }
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor="filter-from"
                className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
              >
                Desde
              </label>
              <input
                id="filter-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="filter-to"
                className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-ink-faint"
              >
                Hasta
              </label>
              <input
                id="filter-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 rounded-lg border border-border bg-surface px-2 text-xs text-ink"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="h-8 rounded-lg border border-border px-2.5 text-xs text-ink-muted hover:text-ink"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* Comparar evolución */}
      {comparablePhotos.length >= 2 ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setComparatorOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--border-strong)] bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-foreground"
          >
            Comparar evolución
          </button>
        </div>
      ) : null}

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface p-10 text-center">
          <ImageIcon className="size-7 text-ink-faint" aria-hidden="true" />
          <p className="text-sm text-ink-muted">
            {images.length === 0
              ? "Aún no hay imágenes para este paciente."
              : "Ninguna imagen coincide con los filtros."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((img, i) => (
            <div
              key={img.id}
              className="group relative overflow-hidden rounded-xl border border-border bg-surface-soft"
            >
              <button
                type="button"
                onClick={() => {
                  setViewerIndex(i);
                  setCompareMode(false);
                }}
                className="relative block aspect-square w-full"
                aria-label="Ampliar imagen"
              >
                {img.url ? (
                  <Image
                    src={img.url}
                    alt={img.caption ?? tagLabel(img.tag)}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <ImageIcon
                      className="size-6 text-ink-faint"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </button>

              {img.source !== "reporte" ? (
                <div className="absolute right-2 top-2">
                  <Tooltip content="Eliminar imagen">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: "¿Eliminar esta imagen?",
                          description: "Esta acción no se puede deshacer.",
                          confirmLabel: "Eliminar",
                          variant: "danger",
                        });
                        if (ok) {
                          await deleteAction(img.id);
                          success("Imagen eliminada");
                        }
                      }}
                      className="inline-flex size-7 items-center justify-center rounded-lg border border-border bg-surface/90 text-ink-muted opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface group-hover:opacity-100"
                      aria-label="Eliminar imagen"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </Tooltip>
                </div>
              ) : null}

              <div className="space-y-1 p-2.5">
                <span
                  className={
                    "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                    (img.source === "reporte"
                      ? "bg-surface-soft text-ink-muted"
                      : "bg-accent-glow text-[#1F4E3D]")
                  }
                >
                  {img.source === "reporte" ? "Reporte" : tagLabel(img.tag)}
                </span>
                {img.caption ? (
                  <p className="truncate text-xs text-ink" title={img.caption}>
                    {img.caption}
                  </p>
                ) : null}
                {formatDate(img.takenAt) ? (
                  <p className="font-mono text-[10px] text-ink-faint">
                    {formatDate(img.takenAt)}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Visor modal */}
      {viewerImage ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/80 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewerIndex(null)}
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {compareNext ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCompareMode((v) => !v);
                  }}
                  className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                >
                  {compareMode ? "Ver una" : "Comparar 2"}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setViewerIndex(null)}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-white/30 text-white hover:bg-white/10"
              aria-label="Cerrar"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="flex min-h-0 flex-1 items-center justify-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            {compareMode && compareNext ? (
              <>
                <ViewerTile image={viewerImage} />
                <ViewerTile image={compareNext} />
              </>
            ) : (
              <ViewerTile image={viewerImage} large />
            )}
          </div>
        </div>
      ) : null}

      {/* Comparador evolución (slider antes/después) */}
      {comparatorOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setComparatorOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display-sans text-lg font-semibold text-ink">
                Comparar evolución
              </h2>
              <button
                type="button"
                onClick={() => setComparatorOpen(false)}
                className="text-ink-faint hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-5" />
              </button>
            </div>
            <PhotoComparator photos={comparablePhotos} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ViewerTile({
  image,
  large,
}: {
  image: GalleryImage;
  large?: boolean;
}) {
  return (
    <div
      className={
        "flex min-h-0 flex-col items-center " + (large ? "w-full" : "w-1/2")
      }
    >
      <div className="relative min-h-0 w-full flex-1">
        {image.url ? (
          <Image
            src={image.url}
            alt={image.caption ?? tagLabel(image.tag)}
            fill
            unoptimized
            sizes="100vw"
            className="object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-white/60">
            <ImageIcon className="size-8" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="mt-3 text-center text-white">
        <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
          {tagLabel(image.tag)}
        </span>
        {image.caption ? (
          <p className="mt-1 text-sm">{image.caption}</p>
        ) : null}
        {formatDate(image.takenAt) ? (
          <p className="mt-0.5 font-mono text-[11px] text-white/60">
            {formatDate(image.takenAt)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
