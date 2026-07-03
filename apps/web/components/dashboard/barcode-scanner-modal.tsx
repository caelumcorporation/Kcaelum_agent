"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

// Modal de escaneo de código de barras / QR con la cámara del dispositivo.
//
// Usa html5-qrcode (carga dinámica para no inflar el bundle ni romper SSR).
// Scan continuo: tras un escaneo exitoso NO se cierra solo; entrega el código
// vía onScan y sigue escuchando hasta que el usuario cierre o el padre lo
// desmonte. Soporta barcodes lineales (UPC/EAN) y QR.

type Props = {
  onScan: (barcode: string) => void;
  onClose: () => void;
};

// Id estable del contenedor donde html5-qrcode monta el <video>.
const REGION_ID = "kcaelum-barcode-region";

type Phase = "starting" | "scanning" | "error";

export function BarcodeScannerModal({ onScan, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>("starting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Reintentos: cambiar este valor relanza el efecto de arranque.
  const [attempt, setAttempt] = useState(0);

  // Instancia de Html5Qrcode. `unknown` porque la lib se importa dinámicamente.
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  // Evita procesar el mismo código repetidamente en ráfaga.
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  // onScan puede cambiar entre renders; lo leemos siempre fresco vía ref.
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    let cancelled = false;
    let instance: {
      start: (
        camera: unknown,
        config: unknown,
        onSuccess: (decoded: string) => void,
        onFailure: (err: string) => void,
      ) => Promise<void>;
      stop: () => Promise<void>;
      clear: () => void;
    } | null = null;

    async function start() {
      setPhase("starting");
      setErrorMsg(null);
      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = mod;
        instance = new Html5Qrcode(REGION_ID, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
          ],
          verbose: false,
        }) as unknown as typeof instance;

        scannerRef.current = instance;

        await instance!.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 160 } },
          (decoded: string) => {
            const now = Date.now();
            const last = lastScanRef.current;
            // Ignora repeticiones del mismo código dentro de 1.5 s.
            if (last.code === decoded && now - last.at < 1500) return;
            lastScanRef.current = { code: decoded, at: now };
            onScanRef.current(decoded);
          },
          () => {
            // Sin lectura en este frame: silencioso (ocurre constantemente).
          },
        );

        if (cancelled) {
          await instance!.stop().catch(() => {});
          return;
        }
        setPhase("scanning");
      } catch (err) {
        if (cancelled) return;
        setPhase("error");
        setErrorMsg(
          err instanceof Error && /permission|denied|notallowed/i.test(err.message)
            ? "No se pudo acceder a la cámara. Revisa los permisos del navegador."
            : "No hay cámara disponible o no se pudo iniciar el escáner.",
        );
      }
    }

    void start();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      if (s) {
        s.stop()
          .then(() => s.clear())
          .catch(() => {});
      }
    };
  }, [attempt]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Escanear código de barras"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-background shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold text-foreground">
            Escanear código
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {/* Contenedor del video. html5-qrcode inyecta el <video> aquí. */}
          <div
            id={REGION_ID}
            className="aspect-[3/2] w-full overflow-hidden rounded-lg bg-black"
          />

          {phase === "starting" && (
            <p className="text-center text-sm text-muted-foreground">
              Iniciando cámara…
            </p>
          )}
          {phase === "scanning" && (
            <p className="text-center text-sm text-muted-foreground">
              Apunta al código de barras o QR del producto.
            </p>
          )}
          {phase === "error" && errorMsg && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-center text-sm text-destructive"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {phase === "error" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttempt((a) => a + 1)}
              >
                Reintentar permisos
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
