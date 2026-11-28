import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_ALGORITHM = "aes-256-gcm";

function encryptionKey() {
  const encoded = process.env.X_TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("X_TOKEN_ENCRYPTION_KEY is not configured.");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("X_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  return key;
}

export function encryptXToken(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(TOKEN_ALGORITHM, encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptXToken(value: string) {
  const [ivText, tagText, ciphertextText] = value.split(".");
  if (!ivText || !tagText || !ciphertextText) throw new Error("Stored X token is invalid.");
  const decipher = createDecipheriv(TOKEN_ALGORITHM, encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}

export type XOAuthState = { userId: string; businessId: string; state: string; verifier: string; expiresAt: number };

function stateSecret() {
  const secret = process.env.X_OAUTH_STATE_SECRET;
  if (!secret || secret.length < 32) throw new Error("X_OAUTH_STATE_SECRET must contain at least 32 characters.");
  return secret;
}

export function signOAuthState(payload: XOAuthState) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", stateSecret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

export function verifyOAuthState(signed: string): XOAuthState | null {
  const [encoded, signatureText] = signed.split(".");
  if (!encoded || !signatureText) return null;
  const expected = createHmac("sha256", stateSecret()).update(encoded).digest();
  const received = Buffer.from(signatureText, "base64url");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as XOAuthState;
    if (!payload.userId || !payload.businessId || !payload.state || !payload.verifier || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function xOAuthConfig() {
  const clientId = process.env.X_CLIENT_ID;
  const clientSecret = process.env.X_CLIENT_SECRET;
  const redirectUri = process.env.X_OAUTH_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) throw new Error("X OAuth app credentials are not configured.");
  return { clientId, clientSecret, redirectUri };
}

export async function xApiRequest(path: string, accessToken: string, init: RequestInit = {}) {
  return fetch(`https://api.x.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) },
    signal: init.signal || AbortSignal.timeout(45_000),
  });
}

export function xErrorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object") {
    const object = payload as { detail?: unknown; title?: unknown; errors?: Array<{ message?: unknown }> };
    if (typeof object.detail === "string") return object.detail.slice(0, 240);
    if (typeof object.title === "string") return object.title.slice(0, 160);
    const message = object.errors?.find((error) => typeof error.message === "string")?.message;
    if (typeof message === "string") return message.slice(0, 240);
  }
  return fallback;
}

export const newPkceVerifier = () => randomBytes(48).toString("base64url");
export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
