"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Apple,
  Bell,
  CalendarDays,
  ChefHat,
  FileStack,
  Keyboard,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Replace,
  Settings,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  ActiveConsultationBadge,
  type ActiveConsultation,
} from "@/components/dashboard/active-consultation-badge";
import { cn } from "@/lib/utils";

// Tooltip oscuro al hover cuando el sidebar está colapsado. Replica la técnica
// del active-consultation-badge (fondo #1A1714 + flecha 8x8 rotada 45°), pero
// posicionado a la derecha del ítem (spec: Workflow v2 - 7 Sidebar colapsable).
function CollapsedTooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-lg bg-[#1A1714] px-2.5 py-1.5 text-[12px] font-medium text-cream opacity-0 shadow-[0_8px_22px_rgba(0,0,0,0.25)] transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100"
    >
      {label}
      <span className="absolute -left-1 top-1/2 size-2 -translate-y-1/2 rotate-45 bg-[#1A1714]" />
    </span>
  );
}

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  badge?: number;
};

type NavGroup = {
  /** Texto del separador (mono uppercase). null = grupo principal sin título. */
  title: string | null;
  items: NavItem[];
};

// Estructura agrupada según el mockup KCAELUM (dashboard / showcase):
// principal · CLÍNICO · NEGOCIO · footer (Alertas + Configuración).
// "Adherencia" ya no es item: es vista del cockpit.
function buildGroups(alertCount: number): NavGroup[] {
  return [
    {
      title: null,
      items: [
        { href: "/dashboard", label: "Inicio", icon: LayoutDashboard },
        { href: "/dashboard/patients", label: "Pacientes", icon: Users },
        { href: "/dashboard/appointments", label: "Citas", icon: CalendarDays },
      ],
    },
    {
      title: "Clínico",
      items: [
        { href: "/dashboard/plans", label: "Planes", icon: Sparkles },
        { href: "/dashboard/templates", label: "Plantillas", icon: FileStack },
        { href: "/dashboard/foods", label: "Alimentos", icon: Apple },
        { href: "/dashboard/recipes", label: "Recetas", icon: ChefHat },
        {
          href: "/dashboard/equivalencias",
          label: "Equivalencias",
          icon: Replace,
        },
      ],
    },
    {
      title: "Negocio",
      items: [
        { href: "/dashboard/finances", label: "Finanzas", icon: Wallet },
        { href: "/dashboard/packages", label: "Packs", icon: Package },
      ],
    },
    {
      title: null,
      items: [
        {
          href: "/dashboard/inbox",
          label: "Alertas",
          icon: Bell,
          badge: alertCount > 0 ? alertCount : undefined,
        },
        { href: "/dashboard/settings", label: "Configuración", icon: Settings },
      ],
    },
  ];
}

export function SidebarNav({
  alertCount = 0,
  activeConsultation,
  pauseConsultationAction,
  finalizeConsultationAction,
}: {
  alertCount?: number;
  activeConsultation?: ActiveConsultation | null;
  pauseConsultationAction?: () => void;
  finalizeConsultationAction?: () => void;
}) {
  const pathname = usePathname();
  const groups = buildGroups(alertCount);
  const [collapsed, setCollapsed] = useState(false);

  // Persistencia en localStorage. Si no hay preferencia guardada y la pantalla
  // es < 768px, arranca colapsado (responsive).
  useEffect(() => {
    const stored = window.localStorage.getItem("kcaelum:sidebar-collapsed");
    if (stored === "true") setCollapsed(true);
    else if (stored === "false") setCollapsed(false);
    else if (window.matchMedia("(max-width: 767px)").matches) setCollapsed(true);
  }, []);

  const toggle = () =>
    setCollapsed((c) => {
      const next = !c;
      window.localStorage.setItem("kcaelum:sidebar-collapsed", String(next));
      return next;
    });

  const badge =
    activeConsultation && pauseConsultationAction && finalizeConsultationAction ? (
      <div className={cn("pb-1 pt-3", collapsed ? "px-1" : "px-3")}>
        <ActiveConsultationBadge
          consultation={activeConsultation}
          collapsed={collapsed}
          pauseAction={pauseConsultationAction}
          finalizeAction={finalizeConsultationAction}
        />
      </div>
    ) : null;

  return (
    <nav
      className={cn(
        "flex flex-col gap-1 p-3 transition-[width] duration-200",
        collapsed ? "w-16 px-2" : "w-56",
      )}
    >
      {/* Toggle colapsar/expandir */}
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expandir menú" : "Colapsar menú"}
        title={collapsed ? "Expandir menú" : "Colapsar menú"}
        className={cn(
          "mb-1 flex items-center gap-2 rounded-lg py-2 text-ink-faint transition-colors hover:bg-surface-soft hover:text-ink",
          collapsed ? "justify-center px-0" : "px-3",
        )}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-4" aria-hidden="true" />
        ) : (
          <>
            <PanelLeftClose className="size-4" aria-hidden="true" />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
              Colapsar
            </span>
          </>
        )}
      </button>

      {groups.map((group, gi) => (
        <div key={group.title ?? `g${gi}`} className="flex flex-col gap-1">
          {gi === groups.length - 1 ? badge : null}
          {!collapsed && group.title ? (
            <div className="px-3 pb-1 pt-4 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-faint">
              {group.title}
            </div>
          ) : gi > 0 ? (
            <div className="my-2 border-t border-border" aria-hidden="true" />
          ) : null}

          {group.items.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            if (item.disabled) {
              return (
                <span
                  key={item.href}
                  className={cn(
                    "group relative flex cursor-not-allowed items-center gap-3 border-l-2 border-transparent py-2 text-sm font-medium text-ink-faint",
                    collapsed ? "justify-center px-0" : "px-3",
                  )}
                  aria-disabled="true"
                  title={collapsed ? item.label : "Próximamente"}
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  {!collapsed ? (
                    <>
                      {item.label}
                      <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                        Pronto
                      </span>
                    </>
                  ) : null}
                  {collapsed ? <CollapsedTooltip label={item.label} /> : null}
                </span>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group relative flex items-center gap-3 border-l-2 py-2 text-sm font-medium transition-colors duration-150",
                  collapsed ? "justify-center px-0" : "px-3",
                  isActive
                    ? "border-accent bg-surface-soft text-ink"
                    : "border-transparent text-ink-muted hover:bg-surface-soft hover:text-ink",
                )}
              >
                <item.icon className="size-4" aria-hidden="true" />
                {!collapsed ? item.label : null}
                {!collapsed && item.badge ? (
                  <span className="ml-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-destructive px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-white">
                    {item.badge}
                  </span>
                ) : null}
                {collapsed && item.badge ? (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-destructive" />
                ) : null}
                {collapsed ? <CollapsedTooltip label={item.label} /> : null}
              </Link>
            );
          })}
        </div>
      ))}

      {/* Atajos de teclado: abre el modal de ayuda (tecla "?"). */}
      <button
        type="button"
        onClick={() =>
          window.dispatchEvent(new Event("kcaelum:open-shortcuts"))
        }
        aria-label="Atajos de teclado"
        title={collapsed ? "Atajos de teclado" : undefined}
        className={cn(
          "group relative mt-2 flex items-center gap-3 rounded-lg py-2 text-sm font-medium text-ink-faint transition-colors hover:bg-surface-soft hover:text-ink",
          collapsed ? "justify-center px-0" : "px-3",
        )}
      >
        <Keyboard className="size-4" aria-hidden="true" />
        {!collapsed ? (
          <>
            <span>Atajos de teclado</span>
            <kbd className="ml-auto grid h-5 min-w-[1.25rem] place-items-center rounded border border-border bg-cream px-1 font-mono text-[10px] text-ink-muted">
              ?
            </kbd>
          </>
        ) : null}
        {collapsed ? <CollapsedTooltip label="Atajos de teclado" /> : null}
      </button>
    </nav>
  );
}
