import Link from "next/link";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type {
  AlertLevel,
  ConsultationAlert,
} from "@/lib/consultations/alerts";

const LEVEL_STYLE: Record<
  AlertLevel,
  {
    color: string;
    tint: string;
    border: string;
    icon: LucideIcon;
    ctaClass: string;
    titleColor: string;
    detailColor: string;
  }
> = {
  info: {
    color: "#1F4E3D",
    tint: "rgba(31,78,61,0.06)",
    border: "rgba(31,78,61,0.18)",
    icon: Info,
    ctaClass: "text-accent",
    titleColor: "#1A1714",
    detailColor: "#5C503F",
  },
  warning: {
    color: "var(--warn)",
    tint: "var(--warn-tint)",
    border: "var(--warn)",
    icon: AlertTriangle,
    ctaClass: "text-warn-ink",
    titleColor: "var(--warn-ink)",
    detailColor: "var(--warn-ink)",
  },
  critical: {
    color: "#B3261E",
    tint: "#FBEDEC",
    border: "#E7BDB9",
    icon: AlertCircle,
    ctaClass: "text-[#B3261E]",
    titleColor: "#1A1714",
    detailColor: "#7C4A45",
  },
};

/**
 * Banner de alertas contextuales priorizadas, entre el stepper y el card del
 * paso activo. Máximo 3 visibles para no saturar.
 */
export function ConsultationAlerts({ alerts }: { alerts: ConsultationAlert[] }) {
  if (alerts.length === 0) return null;

  return (
    <div className="mb-5 space-y-2.5">
      {alerts.slice(0, 3).map((a, i) => {
        const s = LEVEL_STYLE[a.level];
        const Icon = s.icon;
        return (
          <div
            key={`${a.level}-${i}`}
            className="flex items-center gap-3 rounded-panel px-4 py-3.5"
            style={{
              background: s.tint,
              border: `1px solid ${s.border}`,
              borderLeft: `4px solid ${s.color}`,
            }}
          >
            <Icon
              className="size-4 shrink-0"
              style={{ color: s.color }}
              aria-hidden="true"
            />
            <div className="flex-1">
              <p
                className="text-[13px] font-semibold"
                style={{ color: s.titleColor }}
              >
                {a.title}
              </p>
              {a.detail ? (
                <p className="mt-0.5 text-xs" style={{ color: s.detailColor }}>
                  {a.detail}
                </p>
              ) : null}
            </div>
            {a.cta ? (
              <Link
                href={a.cta.href}
                className={`shrink-0 whitespace-nowrap text-[12.5px] font-medium underline underline-offset-2 ${s.ctaClass}`}
              >
                {a.cta.label}
              </Link>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
