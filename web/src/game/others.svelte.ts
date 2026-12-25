// How many others chose the same answer, each time in other words. Never how many were right.
import { othersLine } from "../../../engine/others";
import { LETTERS, blank, type Letter } from "../../../engine/rules";
import { N, W, fill } from "../facts";
import { uid } from "../services/env";
import { store } from "../services/store";
import { event, tellFirsts } from "./event.svelte";

/** The first answers of this game: only they count. `run` is a new random name for every game. */
export const mine = { run: ON_TOGETHER ? store.get("run", null) : null, firsts: ON_TOGETHER ? store.get("firsts", blank(N)) : "" };
let turn = Math.floor(Math.random() * 3);

export function newRun() { mine.run = uid(); mine.firsts = blank(N); store.set("run", mine.run); store.set("firsts", mine.firsts); }
export function firstsHere(q: number, a: Letter) {
  if (!mine.run) newRun(); if (mine.firsts[q] !== "-") return;
  mine.firsts = mine.firsts.slice(0, q) + LETTERS[a] + mine.firsts.slice(q + 1); store.set("firsts", mine.firsts); tellFirsts();
}
/** What to say about it, and its clip. It shows the state before the player's own answer. */
export function others(q: number, a: Letter): { text: string; clip: string } | null {
  if (!event.view?.stats) return null; const o = othersLine(event.view.stats, mine.firsts, q, a, turn++); if (!o) return null;
  const s = W.others.same[o.v]; return { text: !o.n ? W.others.nobody[o.v] : fill(o.more ? s[2] : o.n === 1 ? s[0] : s[1], o.n), clip: o.clip };
}
