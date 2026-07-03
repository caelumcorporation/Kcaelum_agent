// Marquee de stats del cockpit (sistema KCAELUM v8, mockup showcase-dashboard).
// Banda oscura (#1A1714) con scroll horizontal infinito que repite la pista dos
// veces para el loop sin saltos (-50% en kc-scroll). Usa las utilidades
// .kc-marquee / .kc-marquee-track / .kc-marquee-item de globals.css.
//
// Server component puro: recibe stats ya calculados por la page. Cada stat es
// opcional; los nulos se omiten para no inventar cifras.

export type MarqueeStats = {
  adherencia: number | null; // 0-100
  nuevosSemana: number; // pacientes nuevos esta semana
  ingresosMes: number; // PEN del mes
  citasHoy: number;
  planesVencidos: number;
  cobrosPendientes: number;
};

const money = (n: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    maximumFractionDigits: 0,
  }).format(n);

function buildItems(stats: MarqueeStats): string[] {
  const items: string[] = [];
  if (stats.adherencia != null) items.push(`Adherencia ${stats.adherencia}%`);
  if (stats.nuevosSemana > 0)
    items.push(`+${stats.nuevosSemana} pacientes esta semana`);
  if (stats.ingresosMes > 0) items.push(`${money(stats.ingresosMes)} este mes`);
  if (stats.citasHoy > 0)
    items.push(`${stats.citasHoy} ${stats.citasHoy === 1 ? "cita hoy" : "citas hoy"}`);
  if (stats.planesVencidos > 0)
    items.push(
      `${stats.planesVencidos} ${stats.planesVencidos === 1 ? "plan vencido" : "planes vencidos"}`,
    );
  if (stats.cobrosPendientes > 0)
    items.push(
      `${stats.cobrosPendientes} ${stats.cobrosPendientes === 1 ? "cobro pendiente" : "cobros pendientes"}`,
    );
  return items;
}

export function DashboardMarquee({ stats }: { stats: MarqueeStats }) {
  const items = buildItems(stats);
  if (items.length === 0) return null;

  // Duplicamos la pista para el loop continuo (translateX -50%).
  const track = [...items, ...items];

  return (
    <div className="kc-marquee mx-4 my-1 py-3.5 sm:mx-6 lg:mx-8" aria-hidden="true">
      <div className="kc-marquee-track">
        {track.map((label, i) => (
          <span key={i} className="kc-marquee-item">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
