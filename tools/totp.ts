// npm run quiz -- totp: a new setup key for the organiser's authenticator app, with its QR code. It is shown once and written nowhere.
import { randomBytes } from "node:crypto";

/** 32 letters of five bits each: 160 bits, as RFC 4226 recommends. */
export const newSecret = () => [...randomBytes(32)].map(b => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[b & 31]).join("");
export const address = (secret: string) => `otpauth://totp/Quiz%20organiser?secret=${secret}`;

export function totp(): string {
  const secret = newSecret(), url = address(secret);
  return `${draw(qr(url))}

Scan this with an authenticator app, or type in the setup key:
  ${secret.match(/.{4}/g)!.join(" ")}
Address: ${url}

Then set the same key as the secret ADMIN_TOTP of the Worker in the Cloudflare dashboard. It is not saved anywhere:
keep this window private and clear it afterwards. Phone lost, or a new organiser? Run this again and replace the secret;
the old key and everybody who is signed in are out at once.`;
}

/* ---------- a small QR code: bytes, error correction L, sizes 1 to 5 (up to 106 characters), one block, always the same mask ---------- */
/** For each size: how many bytes of data, and how many for correction. */
const SIZES = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]] as const;
const times = (a: number, b: number) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a <<= 1; if (a & 256) a ^= 0x11d; } return r; };

export function qr(text: string): boolean[][] {
  const data = [...new TextEncoder().encode(text)], v = SIZES.findIndex(([n]) => data.length + 2 <= n); if (v < 0) throw new Error("too long for this QR code");
  const [room, extra] = SIZES[v], size = 21 + 4 * v;
  // 4 bits "bytes", 8 bits how many, the bytes, 4 bits "end"; then filled up
  const half = [4, data.length >> 4, data.length & 15, ...data.flatMap(b => [b >> 4, b & 15]), 0], words = Array.from({ length: half.length / 2 }, (_, i) => half[2 * i] << 4 | half[2 * i + 1]);
  for (let i = 0; words.length < room; i++) words.push(i % 2 ? 0x11 : 0xec);
  let by = [1]; for (let i = 0, root = 1; i < extra; i++, root = times(root, 2)) by = [...by, 0].map((x, j) => x ^ (j ? times(by[j - 1], root) : 0));
  const rest = [...words, ...Array<number>(extra).fill(0)]; for (let i = 0; i < room; i++) { const a = rest[i]; by.forEach((x, j) => { rest[i + j] ^= times(x, a); }); }
  const all = [...words, ...rest.slice(room)];

  const m: (boolean | undefined)[][] = Array.from({ length: size }, () => Array(size).fill(undefined)), put = (r: number, c: number, on: boolean) => { if (r >= 0 && c >= 0 && r < size && c < size) m[r][c] = on; };
  for (const [r, c] of [[3, 3], [3, size - 4], [size - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); put(r + y, c + x, d !== 2 && d !== 4); }
  if (v) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) put(size - 7 + y, size - 7 + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < size - 8; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  // which correction and which mask, twice: always L and 0
  const form = 0b111011111000100, bit = (i: number) => !!(form >> i & 1);
  for (let i = 0; i < 15; i++) { put(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, 8, bit(i)); put(8, i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, bit(i)); }
  put(size - 8, 8, true);
  // the bits go up and down in columns of two, from the right; the upright dotted line is left out
  let n = 0; for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--; for (let i = 0; i < size; i++) for (const c of [right, right - 1]) {
      const r = up ? size - 1 - i : i; if (m[r][c] !== undefined) continue; const on = n < all.length * 8 && !!(all[n >> 3] >> 7 - (n & 7) & 1); n++; m[r][c] = on !== ((r + c) % 2 === 0);
    }
  }
  return m as boolean[][];
}
/** Two rows in one line of text, black on white whatever the colours of the terminal, with the white edge that a camera needs. */
export function draw(m: boolean[][]): string {
  const size = m.length, on = (r: number, c: number) => !!m[r]?.[c], out: string[] = [];
  for (let r = -4; r < size + 4; r += 2) { let l = ""; for (let c = -4; c < size + 4; c++) l += " ▄▀█"[+on(r, c) * 2 + +on(r + 1, c)]; out.push(`\x1b[30;107m${l}\x1b[0m`); }
  return out.join("\n");
}
