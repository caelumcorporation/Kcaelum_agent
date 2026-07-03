// Núcleo del autoguardado universal, sin React: una máquina de estados con
// debounce que cualquier hook/componente puede manejar. Vive separada del hook
// `useAutosave` para poder testear la lógica (debounce, carrera saving↔cambio,
// flush, error) en el runner `node` de Vitest sin jsdom ni React Testing Library.
//
// El hook `useAutosave` es una capa fina sobre esta clase.

export type AutosaveState = "idle" | "dirty" | "saving" | "saved" | "error";

export type AutosaveSnapshot = {
  state: AutosaveState;
  lastSavedAt: Date | null;
  error: Error | null;
};

export type AutosaveControllerOptions<TValue> = {
  /** Persiste el valor. Devuelve una promesa que resuelve al guardar. */
  onSave: (value: TValue) => Promise<void>;
  /** ms de inactividad antes de guardar. Default 800. */
  debounceMs?: number;
  /** Comparador de igualdad. Default: JSON.stringify de ambos lados. */
  isEqual?: (a: TValue, b: TValue) => boolean;
  /** Notifica cada cambio de snapshot (el hook hace setState aquí). */
  onSnapshot?: (snapshot: AutosaveSnapshot) => void;
};

function defaultIsEqual<TValue>(a: TValue, b: TValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export class AutosaveController<TValue> {
  private readonly onSave: (value: TValue) => Promise<void>;
  private readonly debounceMs: number;
  private readonly isEqual: (a: TValue, b: TValue) => boolean;
  private onSnapshot?: (snapshot: AutosaveSnapshot) => void;

  private currentValue: TValue;
  private lastSavedValue: TValue;
  private state: AutosaveState = "idle";
  private lastSavedAt: Date | null = null;
  private error: Error | null = null;

  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;
  private savePromise: Promise<void> | null = null;
  /** Hubo un cambio mientras se guardaba: re-disparar al terminar. */
  private rerunPending = false;
  private disposed = false;

  constructor(initialValue: TValue, opts: AutosaveControllerOptions<TValue>) {
    this.onSave = opts.onSave;
    this.debounceMs = opts.debounceMs ?? 800;
    this.isEqual = opts.isEqual ?? defaultIsEqual;
    this.onSnapshot = opts.onSnapshot;
    // El valor inicial se considera ya "guardado": no dispara un save al montar.
    this.currentValue = initialValue;
    this.lastSavedValue = initialValue;
  }

  /** Permite al hook reconectar callbacks tras un re-render sin recrear todo. */
  setHandlers(opts: {
    onSave?: (value: TValue) => Promise<void>;
    onSnapshot?: (snapshot: AutosaveSnapshot) => void;
  }): void {
    if (opts.onSave) this.onSaveRef = opts.onSave;
    if (opts.onSnapshot) this.onSnapshot = opts.onSnapshot;
  }

  // onSave puede cambiar de identidad entre renders (closure nueva); guardamos la
  // última referencia para usarla en el próximo guardado.
  private onSaveRef?: (value: TValue) => Promise<void>;

  get snapshot(): AutosaveSnapshot {
    return {
      state: this.state,
      lastSavedAt: this.lastSavedAt,
      error: this.error,
    };
  }

  private emit(): void {
    this.onSnapshot?.(this.snapshot);
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** Registra el valor actual del form. Programa el guardado con debounce. */
  setValue(value: TValue): void {
    if (this.disposed) return;
    this.currentValue = value;
    if (this.isEqual(value, this.lastSavedValue)) {
      // Volvió al último valor guardado: nada pendiente.
      this.clearTimer();
      if (this.state === "dirty") {
        this.state = "idle";
        this.emit();
      }
      return;
    }
    if (this.state !== "saving") {
      this.state = "dirty";
      this.emit();
    }
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.runSave(false);
    }, this.debounceMs);
  }

  /** Fuerza el guardado inmediato saltando el debounce. */
  async flush(): Promise<void> {
    if (this.disposed) return;
    this.clearTimer();
    await this.runSave(true);
  }

  private async runSave(immediate: boolean): Promise<void> {
    if (this.disposed) return;
    if (this.saving) {
      // Hay un guardado en curso: marca para re-disparar al terminar y espera.
      this.rerunPending = true;
      if (this.savePromise) await this.savePromise;
      return;
    }
    if (this.isEqual(this.currentValue, this.lastSavedValue)) {
      // Nada que guardar.
      if (this.state === "dirty") {
        this.state = "idle";
        this.emit();
      }
      return;
    }

    this.clearTimer();
    const valueToSave = this.currentValue;
    const save = this.onSaveRef ?? this.onSave;
    this.saving = true;
    this.state = "saving";
    this.emit();

    this.savePromise = (async () => {
      try {
        await save(valueToSave);
        this.lastSavedValue = valueToSave;
        this.error = null;
        if (this.isEqual(this.currentValue, this.lastSavedValue)) {
          this.state = "saved";
          this.lastSavedAt = new Date();
        } else {
          // Llegó un valor más nuevo mientras guardábamos.
          this.state = "dirty";
        }
      } catch (e) {
        this.error = e instanceof Error ? e : new Error(String(e));
        this.state = "error";
      } finally {
        this.saving = false;
      }
      this.emit();
    })();

    await this.savePromise;
    this.savePromise = null;

    // Cambios acumulados durante el guardado: re-disparar. El cast evita que el
    // control-flow de TS estreche this.state a "saving" (lo muta el IIFE async).
    const stillDirty = !this.isEqual(this.currentValue, this.lastSavedValue);
    const endedInError = (this.state as AutosaveState) === "error";
    if ((this.rerunPending || stillDirty) && !endedInError) {
      this.rerunPending = false;
      if (immediate) {
        await this.runSave(true);
      } else {
        this.clearTimer();
        this.timer = setTimeout(() => {
          this.timer = null;
          void this.runSave(false);
        }, this.debounceMs);
      }
    }
  }

  /** Limpia timers. No guarda: usa flush() antes si quieres persistir. */
  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
