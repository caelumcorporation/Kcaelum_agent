import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profesional no encontrado",
};

// 404 específico de la página pública de reservas (/n/[slug]). Más claro que el
// genérico: el link puede haber cambiado o el profesional ya no está disponible.
export default function ProfessionalNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm uppercase tracking-widest text-muted-foreground">
        Error 404
      </p>
      <h1 className="text-3xl font-semibold">
        Este profesional no existe o el link cambió
      </h1>
      <p className="max-w-md text-muted-foreground">
        Revisa el enlace que te compartieron. Si crees que es un error,
        contacta directamente al profesional.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Ir al inicio
      </Link>
    </div>
  );
}
