// How many others chose the same answer. Only the first answer of every wheel counts.
import { MANY, SAME, SAME_NOBODY } from "../data/lines";
import { LETTERS, N, letterOf, type Letter } from "./rules";
import { fill } from "./text";
import type { Stats } from "./protocol";

/** Adds the answers a phone has not given before; a first answer is never replaced. */
export const mergeFirsts = (old: string, next: string) => [...old].map((c, i) => c === "-" ? next[i] : c).join("");

export function countOthers(all: Iterable<string>): Stats {
  const c = Array.from({ length: N }, () => [0, 0, 0, 0]);
  for (const a of all) for (let q = 0; q < N; q++) { const k = letterOf(a[q]); if (k !== null) c[q][k]++; }
  return { c };
}

/** The line about it, with its clip; `turn` picks one of three wordings. It shows the state before the player's own answer. */
export function othersLine(stats: Stats | null | undefined, firsts: string, q: number, a: Letter, turn: number): { text: string; clip: string } | null {
  const c = stats?.c?.[q]; if (!c) return null;
  const mine = LETTERS.indexOf(firsts[q]), n = c[a] - (mine === a ? 1 : 0), all = c.reduce((x, y) => x + y, 0) - (mine >= 0 ? 1 : 0), v = turn % 3;
  if (n < 1) return all > 0 && all < 5 ? { text: SAME_NOBODY[v], clip: `e0n${v + 1}` } : null;
  const m = n > 10 && MANY.find(x => n > x);
  return m ? { text: fill(SAME[v][2], m), clip: `e${v + 1}m${m}` }
    : { text: n === 1 ? SAME[v][0] : fill(SAME[v][1], n), clip: `e${v + 1}n${n}` };
}
