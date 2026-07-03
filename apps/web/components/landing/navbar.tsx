import Link from "next/link";

const links = [
  { label: "Producto", href: "#producto" },
  { label: "Portal del paciente", href: "#portal" },
  { label: "Precios", href: "#precios" },
  { label: "Iniciar sesión", href: "/login" },
];

export function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-[rgba(245,239,228,0.7)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-[18px] sm:px-8">
        <Link
          href="/"
          className="font-display text-[22px] font-extrabold uppercase tracking-[-0.01em] text-ink"
        >
          Kcaelum
        </Link>
        <nav className="hidden items-center gap-[30px] md:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-[13px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <Link
          href="/signup"
          className="rounded-md bg-ink px-[18px] py-[9px] text-[13px] font-medium text-cream transition-colors hover:bg-accent"
        >
          Empezar gratis →
        </Link>
      </div>
    </header>
  );
}
