import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AutosaveController,
  type AutosaveSnapshot,
} from "@/lib/hooks/autosave-core";

describe("AutosaveController", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("guarda una vez tras el debounce cuando el valor cambia", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const c = new AutosaveController<string>("a", { onSave, debounceMs: 800 });

    c.setValue("b");
    expect(onSave).not.toHaveBeenCalled(); // todavía en debounce

    await vi.advanceTimersByTimeAsync(800);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("b");
  });

  it("múltiples cambios consecutivos → un solo save con el último valor", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const c = new AutosaveController<string>("", { onSave, debounceMs: 800 });

    c.setValue("a");
    await vi.advanceTimersByTimeAsync(300);
    c.setValue("ab");
    await vi.advanceTimersByTimeAsync(300);
    c.setValue("abc");
    await vi.advanceTimersByTimeAsync(800);

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("abc");
  });

  it("flush() guarda al instante sin esperar el debounce", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const c = new AutosaveController<string>("", { onSave, debounceMs: 800 });

    c.setValue("x");
    await c.flush();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith("x");
  });

  it("no guarda si el valor vuelve a ser el último guardado", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const c = new AutosaveController<string>("a", { onSave, debounceMs: 800 });

    c.setValue("a"); // igual al inicial
    await vi.advanceTimersByTimeAsync(800);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("un error en onSave deja el estado en 'error' y retiene el error", async () => {
    const boom = new Error("falló la red");
    const onSave = vi.fn().mockRejectedValue(boom);
    const snapshots: AutosaveSnapshot[] = [];
    const c = new AutosaveController<string>("", {
      onSave,
      debounceMs: 800,
      onSnapshot: (s) => snapshots.push(s),
    });

    c.setValue("y");
    await vi.advanceTimersByTimeAsync(800);

    expect(c.snapshot.state).toBe("error");
    expect(c.snapshot.error).toBe(boom);
  });

  it("transiciona dirty → saving → saved en el camino feliz", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const states: string[] = [];
    const c = new AutosaveController<string>("", {
      onSave,
      debounceMs: 800,
      onSnapshot: (s) => states.push(s.state),
    });

    c.setValue("z");
    await vi.advanceTimersByTimeAsync(800);

    expect(states).toEqual(["dirty", "saving", "saved"]);
    expect(c.snapshot.lastSavedAt).toBeInstanceOf(Date);
  });

  it("un cambio durante el guardado se persiste en un segundo save", async () => {
    // "Deferred" externo para resolver el primer save a voluntad.
    let resolveFirst = () => {};
    const firstSave = new Promise<void>((r) => {
      resolveFirst = r;
    });
    const onSave = vi
      .fn()
      .mockImplementationOnce(() => firstSave)
      .mockResolvedValue(undefined);
    const c = new AutosaveController<string>("", { onSave, debounceMs: 800 });

    c.setValue("uno");
    await vi.advanceTimersByTimeAsync(800); // dispara el primer save (queda colgado)
    expect(onSave).toHaveBeenCalledTimes(1);

    c.setValue("dos"); // cambia mientras guarda
    resolveFirst(); // resuelve el primer save
    await vi.advanceTimersByTimeAsync(800); // debounce del re-disparo

    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith("dos");
  });

  it("dispose() cancela un guardado pendiente en debounce", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const c = new AutosaveController<string>("", { onSave, debounceMs: 800 });

    c.setValue("nope");
    c.dispose();
    await vi.advanceTimersByTimeAsync(800);

    expect(onSave).not.toHaveBeenCalled();
  });
});
