import { describe, expect, it } from "vitest";

import { formatTimeAgo } from "@/lib/hooks/use-time-ago";

describe("formatTimeAgo", () => {
  const now = new Date("2026-06-29T12:00:00Z").getTime();
  const ago = (ms: number) => formatTimeAgo(new Date(now - ms), now);

  it("muestra 'recién' bajo 5 segundos", () => {
    expect(ago(0)).toBe("recién");
    expect(ago(4_000)).toBe("recién");
  });

  it("muestra segundos hasta el minuto", () => {
    expect(ago(5_000)).toBe("hace 5s");
    expect(ago(30_000)).toBe("hace 30s");
    expect(ago(59_000)).toBe("hace 59s");
  });

  it("muestra minutos hasta la hora", () => {
    expect(ago(60_000)).toBe("hace 1m");
    expect(ago(5 * 60_000)).toBe("hace 5m");
  });

  it("escala a horas y días", () => {
    expect(ago(60 * 60_000)).toBe("hace 1h");
    expect(ago(25 * 60 * 60_000)).toBe("hace 1d");
  });

  it("nunca devuelve tiempos negativos", () => {
    expect(formatTimeAgo(new Date(now + 10_000), now)).toBe("recién");
  });
});
