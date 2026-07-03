import Link from "next/link";

// Footer v8 (spec: Landing.dc.html) — wordmark Kcaelum (Big Shoulders) +
// enlaces legales + crédito "Hecho en Perú".
const links = [
  { label: "Términos", href: "#" },
  { label: "Privacidad", href: "#" },
  { label: "Contacto", href: "#" },
];

export function Footer() {
  return (
    <footer className="w-full border-t border-border">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-10 sm:px-12">
        <Link
          href="/"
          className="font-display text-[18px] font-extrabold uppercase tracking-[-0.01em] text-ink"
        >
          Kcaelum
        </Link>
        <div className="flex gap-[22px] text-[12.5px] text-ink-faint">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </div>
        <span className="font-mono text-[11px] text-ink-faint">
          © 2026 · Hecho en Perú 🇵🇪
        </span>
      </div>
    </footer>
  );
}
