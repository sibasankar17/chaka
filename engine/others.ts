// How many others chose the same answer. Only the first answer of every wheel counts.
import { LETTERS, letterOf, type Letter } from "./rules";
import type { Stats } from "./protocol";

/** "More than so many people" is said in these steps only: there is a clip for each. */
export const MANY: readonly number[] = [100, 50, 40, 30, 20, 15, 10];

/** Adds the answers a phone has not given before; a first answer is never replaced. */
export const mergeFirsts = (old: string, next: string) => [...old].map((c, i) => c === "-" ? next[i] : c).join("");

export function countOthers(all: Iterable<string>, n: number): Stats {
  const c = Array.from({ length: n }, () => [0, 0, 0, 0]);
  for (const a of all) for (let q = 0; q < n; q++) { const k = letterOf(a[q]); if (k !== null) c[q][k]++; }
  return { c };
}

/** `v`: which of the three wordings; `n`: nobody (0), one, several, or more than so many (`more`). */
export interface OthersLine { v: number; n: number; more: boolean; clip: string }
/** What to say about it. It shows the state before the player's own answer. */
export function othersLine(stats: Stats | null | undefined, firsts: string, q: number, a: Letter, turn: number): OthersLine | null {
  const c = stats?.c?.[q]; if (!c) return null;
  const mine = LETTERS.indexOf(firsts[q]), n = c[a] - (mine === a ? 1 : 0), all = c.reduce((x, y) => x + y, 0) - (mine >= 0 ? 1 : 0), v = turn % 3;
  if (n < 1) return all > 0 && all < 5 ? { v, n: 0, more: false, clip: `e0n${v + 1}` } : null;
  const m = n > 10 && MANY.find(x => n > x);
  return m ? { v, n: m, more: true, clip: `e${v + 1}m${m}` } : { v, n, more: false, clip: `e${v + 1}n${n}` };
}
