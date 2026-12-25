// Reads a photographed answer wheel. Takes pixels, gives answers: the photo itself never leaves the phone.
import { FOUR, N, STEP, type Answer, type Letter } from "./rules";
import { CORNERS, KEYS, RINGS, beadAt, checksum, polar, type Point } from "./sheet";

export interface Row { s: "ok" | "blank" | "ask"; a: Answer; maybe: Letter[] }
export interface Reading { id: number; rows: Row[]; at: (x: number, y: number) => [number, number] }
export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

/** The perspective that takes four points to four others. */
export function homography(from: readonly Point[], to: readonly Point[]): ((x: number, y: number) => [number, number]) | null {
  const M: number[][] = [];
  for (let i = 0; i < 4; i++) { const [x, y] = from[i], [u, v] = to[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }
  for (let i = 0; i < 8; i++) {
    let k = i; for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j;
    [M[i], M[k]] = [M[k], M[i]];
    const p = M[i][i]; if (Math.abs(p) < 1e-10) return null;
    for (let n = i; n < 9; n++) M[i][n] /= p;
    for (let j = 0; j < 8; j++) if (j !== i) { const f = M[j][i]; for (let n = i; n < 9; n++) M[j][n] -= f * M[i][n]; }
  }
  const h = M.map(r => r[8]);
  return (x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
}

type Warp = Reading["at"];
/** null: the four corner marks were not found. */
export function readPhoto({ data, width: w, height: h }: Pixels): Reading | null {
  const n = w * h, grey = new Uint8Array(n), sum = new Float64Array((w + 1) * (h + 1));
  for (let i = 0; i < n; i++) grey[i] = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000;
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += grey[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + s; } }
  // black means darker than its own surroundings, so shadows do no harm
  const reach = Math.round(Math.max(w, h) / 11), black = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - reach), x1 = Math.min(w, x + reach), y0 = Math.max(0, y - reach), y1 = Math.min(h, y + reach);
    const m = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    black[y * w + x] = grey[y * w + x] < m * .72 ? 1 : 0;
  }
  const spots = findSpots(black, w, h);
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) for (let k = j + 1; k < spots.length; k++) for (let l = k + 1; l < spots.length; l++) {
    if (spots[i].s > spots[l].s * 4) break;
    const p = [spots[i], spots[j], spots[k], spots[l]], cx = p.reduce((s, q) => s + q.x, 0) / 4, cy = p.reduce((s, q) => s + q.y, 0) / 4;
    p.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    for (let r = 0; r < 4; r++) {
      const f = homography(CORNERS, [0, 1, 2, 3].map(z => { const t = p[(z + r) % 4]; return [t.x, t.y] as const; })); if (!f) continue;
      const id = sheetNumber(f); if (id !== null) return { id, rows: rows(f), at: f };
    }
  }
  return null;

  function darkness(f: Warp, [X, Y]: Point, r: number) {
    let k = 0, t = 0;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) {
      const [u, v] = f(X + dx, Y + dy), a = Math.round(u), b = Math.round(v);
      if (a < 0 || b < 0 || a >= w || b >= h) return -1;
      t++; k += black[b * w + a];
    }
    return k / t;
  }
  function sheetNumber(f: Warp): number | null {
    if (darkness(f, KEYS[0], 6) < .6) return null;
    for (let i = 1; i < 4; i++) { const d = darkness(f, KEYS[i], 6); if (d < 0 || d > .4) return null; }
    const b: number[] = []; for (let i = 0; i < N; i++) b.push(darkness(f, polar(468, i * STEP + STEP / 2), 4) > .5 ? 1 : 0);
    if (b.slice(0, 4).join("") !== "1011") return null;
    const num = (x: number[]) => x.reduce((a, v) => a * 2 + v, 0), id = num(b.slice(4, 16));
    return num(b.slice(16)) === checksum(id) ? id : null;
  }
  function mean(f: Warp, [X, Y]: Point, r: number) {
    let s = 0, t = 0;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) if (dx * dx + dy * dy <= r * r) {
      const [u, v] = f(X + dx, Y + dy); s += grey[Math.min(h - 1, Math.max(0, Math.round(v))) * w + Math.min(w - 1, Math.max(0, Math.round(u)))]; t++;
    }
    return s / t;
  }
  function rows(f: Warp): Row[] {
    return Array.from({ length: N }, (_, q) => {
      const d = RINGS.map((r, a) => { const white = Math.max(mean(f, polar(r, (q + .5) * STEP), 4), mean(f, polar(r, (q - .5) * STEP), 4)); return 1 - mean(f, beadAt(q, a), 13) / white; });
      const sure = FOUR.filter(a => d[a] >= .4), maybe = FOUR.filter(a => d[a] >= .22);
      return !maybe.length ? { s: "blank", a: null, maybe } : sure.length === 1 && maybe.length === 1 ? { s: "ok", a: sure[0], maybe } : { s: "ask", a: null, maybe };
    });
  }
}

/** Solid dark spots that could be corner marks, the largest first. */
function findSpots(black: Uint8Array, w: number, h: number) {
  const n = w * h, seen = new Uint8Array(n), stack = new Int32Array(n), out: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (!black[i] || seen[i]) continue;
    let top = 1, k = 0, a = w, b = 0, c = h, d = 0, sx = 0, sy = 0; stack[0] = i; seen[i] = 1;
    const push = (p: number) => { if (black[p] && !seen[p]) { seen[p] = 1; stack[top++] = p; } };
    while (k < top) {
      const p = stack[k++], x = p % w, y = (p / w) | 0;
      if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; sx += x; sy += y;
      if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w);
    }
    const bw = b - a + 1, bh = d - c + 1;
    if (top > 120 && bw / bh > .5 && bw / bh < 2 && top / (bw * bh) > .44 && a > 0 && c > 0 && b < w - 1 && d < h - 1) out.push({ x: sx / top, y: sy / top, s: top });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 14);
}
