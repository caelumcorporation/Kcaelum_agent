"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm uppercase tracking-widest text-muted-foreground">
            Error inesperado
          </p>
          <h1 className="text-3xl font-semibold">Algo salió mal</h1>
          <p className="max-w-md text-muted-foreground">
            Ocurrió un error al cargar esta página. Podés volver a intentarlo.
          </p>
          {error.digest && (
            <p className="text-xs text-muted-foreground">ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
