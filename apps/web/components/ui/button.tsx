import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// KCAELUM v8 — primary: bg ink → hover bg accent. secondary: border sutil →
// hover border ink. (default = primary; outline = secondary, conservados como
// alias por compatibilidad con call sites existentes.)
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-sans text-sm font-medium ring-offset-background transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-foreground bg-foreground text-background shadow-[0_1px_2px_rgba(26,23,20,0.18)] hover:border-accent hover:bg-accent hover:shadow-[0_6px_16px_-6px_rgba(31,78,61,0.5)] active:translate-y-px active:shadow-[0_1px_2px_rgba(26,23,20,0.18)]",
        primary:
          "border border-foreground bg-foreground text-background shadow-[0_1px_2px_rgba(26,23,20,0.18)] hover:border-accent hover:bg-accent hover:shadow-[0_6px_16px_-6px_rgba(31,78,61,0.5)] active:translate-y-px active:shadow-[0_1px_2px_rgba(26,23,20,0.18)]",
        secondary:
          "border border-border bg-surface text-foreground hover:border-accent hover:bg-surface-soft hover:shadow-[0_0_0_3px_var(--accent-glow)] active:translate-y-px active:bg-surface",
        outline:
          "border border-border bg-surface text-foreground hover:border-accent hover:bg-surface-soft hover:shadow-[0_0_0_3px_var(--accent-glow)] active:translate-y-px active:bg-surface",
        ghost: "text-foreground hover:bg-surface-soft active:bg-border/60",
        link: "text-foreground underline-offset-4 hover:underline",
        destructive:
          "border border-destructive bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(179,38,30,0.2)] hover:shadow-[0_6px_16px_-6px_rgba(179,38,30,0.5)] hover:opacity-95 active:translate-y-px active:shadow-[0_1px_2px_rgba(179,38,30,0.2)]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-9 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
