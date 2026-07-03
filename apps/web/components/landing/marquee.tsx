const items = [
  "Plan clínico en 30s",
  "Portal del paciente",
  "Antropometría ISAK",
  "220+ alimentos peruanos",
  "WhatsApp",
  "Yape · Plin · Culqi",
];

export function Marquee() {
  // Duplicamos los items para que el scroll a -50% sea continuo y sin saltos.
  const loop = [...items, ...items];
  return (
    <div className="kc-marquee py-4">
      <div className="kc-marquee-track">
        {loop.map((item, i) => (
          <span key={`${item}-${i}`} className="kc-marquee-item">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
