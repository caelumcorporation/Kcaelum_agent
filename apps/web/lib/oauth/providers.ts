// ── Tipos y helpers compartidos de los proveedores OAuth ──────────────

export type OAuthProvider = "google" | "zoom" | "paypal" | "outlook";

/** Resultado normalizado del intercambio code → tokens. */
export type TokenExchangeResult = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  scopes: string[];
  /** Email de la cuenta externa, si el provider lo entrega. */
  externalEmail: string | null;
};

/** Falla controlada de un proveedor (config faltante, error del provider). */
export class OAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OAuthError";
  }
}

/** Base URL de la app, para construir los redirect_uri. */
export function appBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

/** Redirect URI canónico de un provider. */
export function callbackUrl(provider: OAuthProvider): string {
  return `${appBaseUrl()}/api/auth/${provider}/callback`;
}

/** Calcula `expires_at` a partir de `expires_in` (segundos). */
export function expiresAtFromSeconds(
  expiresIn: number | undefined | null,
): Date | null {
  if (typeof expiresIn !== "number" || !Number.isFinite(expiresIn)) return null;
  return new Date(Date.now() + expiresIn * 1000);
}
