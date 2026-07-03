// Composición del preview del hero (spec: Landing.dc.html):
// card de dashboard claro con 3 KPIs (el de "Mes" en card verde accent) +
// sparkline oscuro, y un "teléfono oscuro flotante" con la vista del paciente.
const stats = [
  { label: "Pacientes", value: "42", accent: false },
  { label: "Adherencia", value: "87%", accent: false },
  { label: "Mes", value: "S/4 158", accent: true },
];

export function DashboardPreview({
  proName = "Bruno",
  patientName = "Briana",
}: {
  /** Nombre del nutricionista en el saludo del dashboard. */
  proName?: string;
  /** Nombre del paciente en la vista móvil flotante. */
  patientName?: string;
}) {
  return (
    <div className="relative">
      {/* dashboard card claro */}
      <div className="overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_30px_70px_-24px_rgba(26,23,20,0.3)]">
        {/* browser bar */}
        <div className="flex items-center gap-[7px] border-b border-border bg-surface-soft px-3.5 py-2.5">
          <span className="size-2.5 rounded-full bg-[#E5847A]" />
          <span className="size-2.5 rounded-full bg-[#E0C57A]" />
          <span className="size-2.5 rounded-full bg-[#8FB37A]" />
          <span className="flex-1 text-center font-mono text-[10px] text-ink-faint">
            nutricion.kcaelum.com
          </span>
        </div>

        <div className="px-[26px] pb-6 pt-6">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
            Resumen · hoy
          </p>
          <h3 className="mb-[18px] font-display-sans text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">
            Buen día, {proName}.
          </h3>

          <div className="grid grid-cols-3 gap-2">
            {stats.map((s) => (
              <div
                key={s.label}
                className={
                  s.accent
                    ? "rounded-[9px] bg-accent p-[13px] text-white"
                    : "rounded-[9px] border border-border bg-surface-soft p-[13px]"
                }
              >
                <p
                  className={
                    s.accent
                      ? "font-mono text-[8px] uppercase tracking-[0.04em] text-white/60"
                      : "font-mono text-[8px] uppercase tracking-[0.04em] text-ink-faint"
                  }
                >
                  {s.label}
                </p>
                <p
                  className={
                    s.accent
                      ? "font-display text-[28px] font-extrabold leading-none text-white"
                      : "font-display text-[28px] font-extrabold leading-none text-ink"
                  }
                >
                  {s.value}
                </p>
              </div>
            ))}
          </div>

          {/* sparkline oscuro */}
          <div className="mt-3.5 flex h-[90px] items-end rounded-[10px] bg-[#14120E] p-3.5">
            <svg
              viewBox="0 0 360 56"
              preserveAspectRatio="none"
              className="h-14 w-full"
              aria-hidden="true"
            >
              <path
                d="M4,44 L60,32 L120,36 L180,22 L240,26 L310,12 L356,8"
                fill="none"
                stroke="#4FB58C"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* teléfono oscuro flotante — vista del paciente */}
      <div className="absolute -bottom-9 -right-[18px] w-[150px] rounded-[26px] bg-black p-[5px] shadow-[0_24px_50px_-16px_rgba(26,23,20,0.5)]">
        <div className="overflow-hidden rounded-[22px] bg-[#0E0D0B] p-3">
          <p className="mb-1.5 font-mono text-[7px] uppercase tracking-[0.16em] text-[#6B6358]">
            Día 40
          </p>
          <p className="font-display text-[18px] font-extrabold uppercase leading-[0.85] text-[#EFE9DC]">
            Vamos,
            <br />
            <span className="text-[#4FB58C]">{patientName}</span>
          </p>
          <div className="mt-2.5 rounded-[12px] border border-[#221F18] bg-[#16140F] p-[11px]">
            <p className="font-mono text-[6.5px] uppercase tracking-wide text-[#6B6358]">
              Restante
            </p>
            <p className="font-display text-[30px] font-black leading-[0.8] text-[#EFE9DC]">
              670
            </p>
            <div className="mt-2 h-[5px] overflow-hidden rounded-[3px] bg-[#221F18]">
              <span className="block h-full w-[64%] bg-gradient-to-r from-[#2A6B53] to-[#4FB58C]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
