import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

// ── Cifrado simétrico de tokens OAuth (AES-256-GCM) ───────────────────
//
// Los tokens de acceso/refresco de los proveedores OAuth NUNCA se guardan
// en claro. Se cifran en el server con AES-256-GCM antes de persistirlos
// en `professional_oauth_connections` y se descifran al volver a usarlos.
//
// Env requerida: OAUTH_ENCRYPTION_KEY
//   Cadena secreta (recomendado: 32+ bytes aleatorios en base64 o hex).
//   Se deriva a una clave de 32 bytes vía SHA-256, así que cualquier
//   longitud sirve, pero usa un secreto fuerte. NO lleva prefijo
//   NEXT_PUBLIC_ (es server-only).
//
// Formato del valor cifrado: "v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>".

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12; // recomendado para GCM

function getKey(): Buffer {
  const secret = process.env.OAUTH_ENCRYPTION_KEY;
  if (!secret) {
    throw new Error(
      "OAUTH_ENCRYPTION_KEY no está configurada. Es necesaria para cifrar los tokens OAuth.",
    );
  }
  // Deriva 32 bytes deterministas a partir del secreto.
  return createHash("sha256").update(secret).digest();
}

/** Indica si el cifrado está configurado (sin lanzar). */
export function isOAuthCryptoConfigured(): boolean {
  return Boolean(process.env.OAUTH_ENCRYPTION_KEY);
}

/** Cifra un token. Devuelve null si la entrada es null/undefined/vacía. */
export function encryptToken(plain: string | null | undefined): string | null {
  if (!plain) return null;
  const key = getKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

/** Descifra un token cifrado. Devuelve null si la entrada es null/vacía. */
export function decryptToken(
  encrypted: string | null | undefined,
): string | null {
  if (!encrypted) return null;
  const parts = encrypted.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error("Token cifrado con formato inválido.");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getKey();
  const iv = Buffer.from(ivB64!, "base64");
  const authTag = Buffer.from(tagB64!, "base64");
  const ciphertext = Buffer.from(dataB64!, "base64");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}
