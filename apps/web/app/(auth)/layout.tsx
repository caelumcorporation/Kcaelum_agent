import Link from "next/link";

// Layout fullscreen para Auth (login, signup, recuperación). Sin navbar
// superior: solo un wordmark discreto arriba a la izquierda y la tarjeta
// del formulario centrada vertical y horizontalmente.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="absolute left-6 top-6 font-display text-xl font-extrabold uppercase tracking-tight text-ink transition-opacity duration-150 hover:opacity-80 sm:left-8 sm:top-8"
      >
        Kcaelum
      </Link>
      <main className="w-full max-w-md">{children}</main>
    </div>
  );
}
