import { cn } from "@/lib/utils";

/**
 * Skeleton genérico — un bloque que reserva espacio mientras carga contenido
 * async. Combina un pulse sutil con un shimmer (gradiente que barre de
 * izquierda a derecha) para una percepción de carga más viva. v8.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "relative animate-pulse overflow-hidden rounded-md bg-secondary/80",
        "before:absolute before:inset-0 before:-translate-x-full",
        "before:animate-[kc-shimmer_1.8s_ease-in-out_infinite]",
        "before:bg-gradient-to-r before:from-transparent before:via-black/[0.05] before:to-transparent",
        "dark:before:via-white/[0.06]",
        className,
      )}
      {...props}
    />
  );
}
