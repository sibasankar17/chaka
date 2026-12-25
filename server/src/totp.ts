// The codes of an authenticator app, as every such app makes them (RFC 6238): SHA-1, six digits, a new one every 30 seconds.
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const stepAt = (now: number) => Math.floor(now / 30000);

/** The secret (base32) as bytes. Null if it is missing, misspelt or shorter than 160 bits: then nobody can sign in. */
export function secretOf(text: string): Uint8Array<ArrayBuffer> | null {
  const s = text.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase(); if (!/^[A-Z2-7]{32,}$/.test(s) || [1, 3, 6].includes(s.length % 8)) return null;
  const out = new Uint8Array(Math.floor(s.length * 5 / 8)); let had = 0, bits = 0, n = 0;
  for (const c of s) { had = (had << 5 | LETTERS.indexOf(c)) & 0xfff; bits += 5; if (bits >= 8) { bits -= 8; out[n++] = had >> bits & 255; } }
  return out;
}
export async function codeAt(secret: Uint8Array<ArrayBuffer>, step: number) {
  const time = new DataView(new ArrayBuffer(8)); time.setBigUint64(0, BigInt(step));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), h = new DataView(await crypto.subtle.sign("HMAC", key, time.buffer));
  return String((h.getUint32(h.getUint8(19) & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
}
/** Which step this code belongs to: now, or one before or after, because clocks differ; 0 if to none. `used`: the last step that let somebody in;
 *  it and everything before it is over. Every step is compared to the end, so the time it takes says nothing. */
export async function stepOf(secret: Uint8Array<ArrayBuffer>, code: string, now: number, used: number) {
  let found = 0;
  for (const step of [-1, 0, 1].map(d => stepAt(now) + d)) {
    const right = await codeAt(secret, step); let other = code.length ^ right.length; for (let i = 0; i < 6; i++) other |= right.charCodeAt(i) ^ code.charCodeAt(i);
    found = Math.max(found, +(other === 0 && step > used) * step);
  }
  return found;
}
