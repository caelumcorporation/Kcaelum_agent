// Grid asimétrica v8: 1 card grande (col span 2 rows) + 2 cards chicas con
// número display gigante. Spec: docs/reference/kcaelum-visual-v8.html.
export function Features() {
  return (
    <section id="producto" className="w-full bg-surface-soft px-5 py-24 sm:px-12">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-14 flex flex-wrap items-end justify-between gap-10">
          <div className="kc-pill">Tres piezas que cambian todo</div>
          <h2 className="max-w-[700px] font-display text-[clamp(40px,5vw,68px)] font-bold uppercase leading-none tracking-[-0.025em] text-ink">
            Lo que tu consulta no tenía{" "}
            <span className="font-medium text-ink-muted">hasta hoy.</span>
          </h2>
        </div>

        <div className="grid gap-3.5 lg:grid-cols-[1.4fr_1fr] lg:grid-rows-2">
          {/* Big card */}
          <article
            id="portal"
            className="flex flex-col rounded-xl border border-border bg-gradient-to-b from-surface to-surface-soft p-7 lg:row-span-2"
          >
            <p className="mb-[18px] font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
              01 · Portal del paciente
            </p>
            <h3 className="mb-3 font-display-sans text-[30px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
              Un portal premium que tus pacientes abren todos los días.
            </h3>
            <p className="max-w-[440px] flex-1 text-sm leading-[1.6] text-ink-muted">
              Su plan, su progreso, sus mediciones y un chat directo contigo —
              con tu marca y tu color. La cara que justifica tu ticket.
            </p>
          </article>

          {/* Small card 1 */}
          <article className="flex flex-col rounded-xl border border-border bg-surface p-7">
            <p className="mb-[18px] font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
              02 · Plan clínico
            </p>
            <p className="mb-3 font-display text-[64px] font-extrabold uppercase leading-none tracking-[-0.05em] text-ink">
              30
              <span className="font-display-sans text-[24px] font-light lowercase tracking-normal text-ink-muted">
                s
              </span>
            </p>
            <h3 className="mb-3 font-display-sans text-[20px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
              Planes generados con tu criterio.
            </h3>
            <p className="text-[13.5px] leading-[1.6] text-ink-muted">
              Macros, intercambios y porciones con alimentos peruanos.
            </p>
          </article>

          {/* Small card 2 */}
          <article className="flex flex-col rounded-xl border border-border bg-surface p-7">
            <p className="mb-[18px] font-mono text-[10px] uppercase tracking-[0.22em] text-accent">
              03 · Cobros locales
            </p>
            <p className="mb-3 font-display text-[64px] font-extrabold uppercase leading-none tracking-[-0.05em] text-ink">
              3
            </p>
            <h3 className="mb-3 font-display-sans text-[20px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
              Yape, Plin y Culqi en un clic.
            </h3>
            <p className="text-[13.5px] leading-[1.6] text-ink-muted">
              Cobra con los métodos que tus pacientes ya usan.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
