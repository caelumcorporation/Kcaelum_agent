import { Skeleton } from "@/components/ui/skeleton";

/**
 * Esqueleto genérico para vistas de lista del dashboard.
 * Header (título + subtítulo + botón de acción) + 5 filas de tabla.
 */
export function ListSkeleton({
  title,
  hasAction = true,
  rows = 5,
}: {
  title?: string;
  hasAction?: boolean;
  rows?: number;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-3">
          {title ? (
            <h1 className="font-display-sans text-3xl font-semibold tracking-tight text-ink">
              {title}
            </h1>
          ) : (
            <Skeleton className="h-8 w-48" />
          )}
          <Skeleton className="h-4 w-72" />
        </div>
        {hasAction && <Skeleton className="h-10 w-36" />}
      </div>
      <div className="rounded-lg border border-border bg-surface">
        <div className="space-y-0 divide-y divide-border">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 p-4"
            >
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
