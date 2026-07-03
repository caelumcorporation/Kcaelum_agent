"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Apple,
  CalendarDays,
  Salad,
  Search,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

type Results = {
  patients: { id: string; name: string }[];
  plans: { id: string; title: string; patientId: string }[];
  foods: { id: string; name: string }[];
};

const EMPTY: Results = { patients: [], plans: [], foods: [] };

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>(EMPTY);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Atajo Cmd/Ctrl+K.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    function onOpen() {
      setOpen(true);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener("open-command-palette", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-palette", onOpen);
    };
  }, []);

  // Búsqueda con debounce.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults(EMPTY);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (res.ok) setResults((await res.json()) as Results);
      } catch {
        setResults(EMPTY);
      }
    }, 220);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/40 p-4 pt-[12vh] backdrop-blur-sm animate-[kc-overlay-in_0.16s_ease-out]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-[0_28px_80px_-24px_rgba(26,23,20,0.5)] ring-1 ring-black/[0.04] animate-[kc-pop-in_0.18s_cubic-bezier(0.22,1,0.36,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command shouldFilter={false} className="w-full">
          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="size-4 text-ink-faint" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Buscar pacientes, planes, alimentos…"
              className="w-full bg-transparent py-4 text-[15px] text-ink outline-none ring-0 focus:ring-0 focus-visible:ring-0 placeholder:text-ink-faint"
            />
            <kbd className="rounded-md border border-border bg-surface-soft px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[60vh] overflow-auto p-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-ink-faint">
            <Command.Empty className="px-3 py-6 text-center text-sm text-ink-muted">
              {query.trim().length < 2
                ? "Escribe para buscar…"
                : "Sin resultados."}
            </Command.Empty>

            {results.patients.length > 0 ? (
              <Command.Group heading="Pacientes">
                {results.patients.map((p) => (
                  <Item
                    key={p.id}
                    onSelect={() => go(`/dashboard/patients/${p.id}`)}
                  >
                    <Users className="size-4 text-ink-muted" />
                    {p.name}
                  </Item>
                ))}
              </Command.Group>
            ) : null}

            {results.plans.length > 0 ? (
              <Command.Group heading="Planes">
                {results.plans.map((pl) => (
                  <Item
                    key={pl.id}
                    onSelect={() =>
                      go(`/dashboard/patients/${pl.patientId}/plans/${pl.id}`)
                    }
                  >
                    <Salad className="size-4 text-ink-muted" />
                    {pl.title}
                  </Item>
                ))}
              </Command.Group>
            ) : null}

            {results.foods.length > 0 ? (
              <Command.Group heading="Alimentos">
                {results.foods.map((f) => (
                  <Item key={f.id} onSelect={() => go(`/dashboard/foods`)}>
                    <Apple className="size-4 text-ink-muted" />
                    {f.name}
                  </Item>
                ))}
              </Command.Group>
            ) : null}

            <Command.Group heading="Acciones">
              <Item onSelect={() => go("/dashboard/patients/new")}>
                <UserPlus className="size-4 text-ink-muted" /> Nuevo paciente
              </Item>
              <Item onSelect={() => go("/dashboard/appointments")}>
                <CalendarDays className="size-4 text-ink-muted" /> Ver agenda
              </Item>
              <Item onSelect={() => go("/dashboard/finances")}>
                <Wallet className="size-4 text-ink-muted" /> Ir a finanzas
              </Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

function Item({
  children,
  onSelect,
}: {
  children: React.ReactNode;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-ink transition-colors data-[selected=true]:bg-accent-glow data-[selected=true]:text-ink"
    >
      {children}
    </Command.Item>
  );
}
