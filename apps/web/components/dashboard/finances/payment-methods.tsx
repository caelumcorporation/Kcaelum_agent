// Card "Métodos de pago" del mockup `finanzas`: desglose de cobros por método
// (Yape / Plin / Culqi / Efectivo / …) con barra de porcentaje y monto. Solo
// recibe datos ya agregados por el Server Component.

export type MethodBreakdown = {
  method: string;
  label: string;
  amount: number;
  pct: number; // 0-100
  color: string;
};

const money = (n: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    maximumFractionDigits: 0,
  }).format(n);

export function PaymentMethods({ items }: { items: MethodBreakdown[] }) {
  return (
    <section
      className="kc-enter-item rounded-2xl border border-border bg-surface p-6"
      style={{ "--kc-i": 4 } as React.CSSProperties}
    >
      <h2 className="mb-5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
        Métodos de pago
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Aún no hay cobros para desglosar por método.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((m) => (
            <div key={m.method}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="font-display-sans text-[14px] font-semibold text-ink">
                  {m.label}
                </span>
                <span className="font-mono text-[12px] text-ink-muted">
                  {m.pct}% · {money(m.amount)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-soft">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${m.pct}%`, background: m.color }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
