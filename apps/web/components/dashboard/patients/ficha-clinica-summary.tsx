import Link from "next/link";

// "Ficha clínica · resumen" lateral del mockup `ficha`: condiciones de salud,
// alimentos preferidos y lo que evita / alergias. Resumen compacto; el detalle
// completo vive en el tab "Ficha clínica". Solo recibe texto ya cargado.

type Props = {
  patientId: string;
  medicalConditions: string | null;
  foodPreferences: string | null;
  foodDislikes: string | null;
  allergies: string | null;
};

function Block({
  title,
  value,
  highlight,
}: {
  title: string;
  value: string | null;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
        {title}
      </p>
      <p
        className={`mt-1 text-[13px] leading-[1.5] ${
          highlight ? "font-medium text-ink" : "text-ink-muted"
        }`}
      >
        {value?.trim() ? value : "—"}
      </p>
    </div>
  );
}

export function FichaClinicaSummary({
  patientId,
  medicalConditions,
  foodPreferences,
  foodDislikes,
  allergies,
}: Props) {
  const evita = [allergies, foodDislikes]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
          Ficha clínica · resumen
        </h2>
        <Link
          href={`/dashboard/patients/${patientId}?tab=ficha`}
          className="font-sans text-[12px] text-ink-muted transition-colors hover:text-ink"
        >
          Ver completa →
        </Link>
      </div>
      <div className="flex flex-col gap-4">
        <Block
          title="Condiciones de salud"
          value={medicalConditions}
          highlight
        />
        <Block title="Alimentos preferidos" value={foodPreferences} />
        <Block title="Evita / alergias" value={evita || null} />
      </div>
    </section>
  );
}
