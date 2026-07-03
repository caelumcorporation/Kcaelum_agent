"use client";

import { useCountUp } from "@/lib/motion/use-count-up";

// Precio del pack con count-up (handoff §06). Anima el entero soles; los
// céntimos se fijan al final. Respeta prefers-reduced-motion vía useCountUp.
export function PackagePrice({
  price,
  dark = false,
}: {
  price: number;
  dark?: boolean;
}) {
  const whole = Math.floor(price);
  const cents = Math.round((price - whole) * 100);
  const animated = useCountUp(whole);
  return (
    <span
      className={`font-display text-[40px] font-black leading-[0.85] tracking-tight ${
        dark ? "text-white" : "text-ink"
      }`}
    >
      S/{animated.toLocaleString("es-PE")}
      <span className="text-xl">.{cents.toString().padStart(2, "0")}</span>
    </span>
  );
}
