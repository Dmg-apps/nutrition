/**
 * Cifrado simétrico AES-GCM (WebCrypto, disponible en Node y Cloudflare Workers)
 * para guardar los tokens de Google. Clave: GOOGLE_TOKEN_KEY (32 bytes en base64).
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

async function importKey(keyB64: string): Promise<CryptoKey> {
  const raw = b64ToBytes(keyB64);
  if (raw.length !== 32) throw new Error("GOOGLE_TOKEN_KEY debe tener 32 bytes en base64");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plain: string, keyB64: string): Promise<string> {
  const key = await importKey(keyB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain)));
  return `v1:${bytesToB64(iv)}:${bytesToB64(ct)}`;
}

export async function decryptSecret(payload: string, keyB64: string): Promise<string> {
  const [v, ivB64, ctB64] = payload.split(":");
  if (v !== "v1" || !ivB64 || !ctB64) throw new Error("Formato cifrado no válido");
  const key = await importKey(keyB64);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(ivB64) }, key, b64ToBytes(ctB64));
  return dec.decode(pt);
}
