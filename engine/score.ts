// Points, places and awards. Worked out from the wheels whenever needed, never stored: correcting the key corrects every score.
import { LETTERS, POINTS } from "./rules";
import { same } from "./text";
import type { Awards, Marks, Spin } from "./protocol";

export interface Scored { id: string; name: string; village: string; answers: string; helped: number; at: number }

export function mark(w: Scored, key: string | null, spins: readonly Spin[]): Omit<Marks, "rank"> {
  let built = 0, right = 0;
  for (let q = 0; q < w.answers.length; q++) { if (w.answers[q] !== "-") built++; if (key && w.answers[q] === key[q]) right++; }
  const sun = POINTS.sun * spins.filter(s => w.answers[s.q] === s.a).length, own = Math.floor((built - w.helped) / POINTS.ownEvery);
  return { built, right, sun, own, score: built + right + sun + own };
}

export function rank<T extends Scored>(wheels: readonly T[], key: string | null, spins: readonly Spin[]): (T & Marks)[] {
  const all = wheels.map(w => ({ ...w, ...mark(w, key, spins), rank: 0 })).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  all.forEach((e, i) => { e.rank = i && e.score === all[i - 1].score ? all[i - 1].rank : i + 1; });
  return all;
}

/** Twin wheels: the two most alike from different villages. Village cup: the best average, three wheels or more. */
export function awards(ranked: readonly (Scored & Marks)[]): Awards {
  const all = [...ranked].sort((a, b) => a.at - b.at).map(e => {
    const m: number[] = Array(Math.ceil(e.answers.length / 8)).fill(0);   // four bits for each answer, so that comparing every pair stays quick
    for (let q = 0; q < e.answers.length; q++) { const a = LETTERS.indexOf(e.answers[q]); if (a >= 0) m[q >> 3] |= 1 << ((q & 7) * 4 + a); }
    return { e, m, v: same(e.village) };
  });
  let best = 0, pair: [Scored, Scored] | null = null;
  const groups = new Map<string, { village: string; n: number; sum: number }>();
  all.forEach((x, i) => {
    const g = groups.get(x.v) || { village: x.e.village, n: 0, sum: 0 };
    g.n++; g.sum += x.e.score; groups.set(x.v, g);
    for (let j = 0; j < i; j++) {
      const y = all[j]; if (x.v === y.v) continue;
      let s = 0; for (let k = 0; k < x.m.length; k++) s += ones(x.m[k] & y.m[k]);
      if (s > best) { best = s; pair = [y.e, x.e]; }
    }
  });
  const cup = [...groups.values()].filter(g => g.n >= 3).sort((a, b) => b.sum / b.n - a.sum / a.n || b.n - a.n)[0];
  return {
    twins: pair && { same: best, who: (pair as [Scored, Scored]).map(({ name, village }) => ({ name, village })) },
    cup: cup ? { village: cup.village, n: cup.n, avg: Math.round(cup.sum / cup.n) } : null,
  };
}
function ones(x: number) { x -= x >>> 1 & 0x55555555; x = (x & 0x33333333) + (x >>> 2 & 0x33333333); return Math.imul(x + (x >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; }
