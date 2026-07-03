import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// KCAELUM v8 — pill de estado. `accent` (verde botánico) para estados positivos
// ("En plan"), `warn` (tono cálido) para "Revisar", `muted`/`outline` neutros.
const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full font-mono text-[10px] font-medium uppercase tracking-[0.1em] leading-none",
  {
    variants: {
      variant: {
        accent: "bg-accent-glow text-accent",
        warn: "bg-warn-tint text-warn-ink",
        muted: "bg-surface-soft text-ink-muted",
        outline: "border border-border text-ink-muted",
        solid: "bg-accent text-white",
      },
      size: {
        default: "px-2.5 py-1",
        sm: "px-2 py-0.5",
      },
    },
    defaultVariants: {
      variant: "accent",
      size: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
