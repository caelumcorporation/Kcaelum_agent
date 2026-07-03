import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm uppercase tracking-widest text-muted-foreground">
        Error 404
      </p>
      <h1 className="text-3xl font-semibold">Página no encontrada</h1>
      <p className="max-w-md text-muted-foreground">
        La dirección que buscas no existe o fue movida.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Volver al inicio
      </Link>
    </div>
  );
}
