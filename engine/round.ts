// One player's wheel in the making: what was answered, and which rule applies to the next tap.
// Plain data and plain functions: no screen, no sound, no clock of its own.
import { FOUR, pick, type Answer, type Letter, type Random } from "./rules";
import type { Shape } from "./quiz";

export interface Round {
  choices: readonly number[]; second: readonly boolean[];   // answers of each question; second chance here
  answers: Answer[]; cur: number;
  last: { q: number; a: Letter }[];            // the last few choices, for "three times the same letter"
  guess: Answer[]; helped: boolean[];          // the wheel's guesses, and which of them were taken
  spent: number[];                             // seconds thought about each question
  heard: boolean[]; asked: boolean[];          // story opened; asked to stay in the middle of it
  carved: boolean[]; readyAt: number[];        // the answers have been carved in, and since when
  kept: boolean[]; weigh: number;              // second chance: used, and the question being weighed (-1: none)
  rush: number; skips: number; taps: number[]; inviteAt: number;
}
export const newRound = ({ choices, twice }: Shape, random: Random = Math.random): Round => {
  const of = <T>(v: T): T[] => Array(choices.length).fill(v);
  return { choices, second: choices.map((_, q) => twice.has(q)), answers: of<Answer>(null), cur: 0, last: [], guess: of<Answer>(null), helped: of(false),
    spent: of(0), heard: of(false), asked: of(false), carved: of(false), readyAt: of(0), kept: of(false), weigh: -1, rush: 0, skips: 0, taps: [],
    inviteAt: 3 + Math.floor(random() * 2) };
};

/** A word of praise when the wheel is a quarter, a half and three quarters built: which of the three, or -1. */
export function stageAt(done: number, n: number): number {
  const at = [n / 4, n / 2, n * 3 / 4].map(Math.round); return done > 0 && done < n ? at.indexOf(done) : -1;
}
export const HELP_AFTER = 40;                                 // seconds until the wheel makes a guess

export const built = (r: Round) => r.answers.filter(a => a != null).length;
export const isEmpty = (r: Round) => r.answers.every(a => a == null);
export const openOthers = (r: Round) => r.answers.filter((a, q) => a == null && q !== r.cur).length;
/** The next open question after this one, going round once; -1 when the wheel is full. */
export const nextOpen = (r: Round, from = r.cur) => { const n = r.answers.findIndex((v, i) => v == null && i > from); return n < 0 ? r.answers.indexOf(null) : n; };
export const resumeAt = (r: Round, at: number) => r.answers[at] === null ? at : nextOpen(r, at);
/** Second chance: this story comes only after the first answer. Not on the last open question. */
export const held = (r: Round, q: number) => r.second[q] && r.answers[q] == null && r.answers.filter(a => a == null).length > 1;

/** `fast`: racing through the questions; `know`: answered in the middle of a story. */
export type Mood = "fast" | "know";
export interface Outcome { done: number; fresh: boolean; stage: number; twice: boolean; thrice: boolean; plain: boolean; mood: Mood | null; weighing: boolean }
/** Takes an answer. `here`: given on the question on show; `cut`: in the middle of its story. */
export function answer(r: Round, q: number, a: Letter, c: { here: boolean; cut: boolean; now: number }): Outcome {
  const n = r.answers.length, weighing = c.here && r.weigh === q, quick = c.here && !r.heard[q] && c.now - r.readyAt[q] < 1500;
  const past = r.last.filter(p => p.q !== q);
  const run = r.answers[q] !== a && past.length > 1 && past.slice(-2).every(p => p.a === a) && (past.length < 3 || past.at(-3)!.a !== a);
  const before = built(r);
  r.last = [...past, { q, a }].slice(-4); r.answers[q] = a; r.helped[q] = r.guess[q] === a;
  const done = built(r), fresh = done > before, stage = stageAt(done, n);
  const twice = c.here && fresh && done < n && r.second[q] && !r.kept[q], thrice = run && !twice && stage < 0;
  if (c.here && fresh) { r.rush = quick ? r.rush + 1 : 0; r.skips = 0; }
  const plain = c.here && fresh && done < n && stage < 0 && !twice && !thrice, mood = !plain ? null : r.rush > 2 ? "fast" : c.cut ? "know" : null;
  if (mood === "fast") r.rush = 0;
  return { done, fresh, stage: fresh ? stage : -1, twice, thrice, plain, mood, weighing };
}
/** A slip of the thumb: until the page turns, another tap simply changes the answer. */
export function correct(r: Round, q: number, a: Letter) {
  if (r.answers[q] === a) return false;
  r.answers[q] = a; r.last = r.last.map(p => p.q === q ? { q, a } : p); r.helped[q] = r.guess[q] === a; return true;
}

/** A question the wheel may stop on: an open one if there is any; none if this is the last open one. */
export function luckyQuestion(r: Round, random: Random = Math.random): number {
  const all = [...r.answers.keys()].filter(q => q !== r.cur), can = all.filter(q => r.answers[q] == null);
  return can.length ? pick(can, random) : r.answers[r.cur] == null ? -1 : pick(all, random);
}
/** A pure guess (nobody's phone knows the answers), but never the same letter a third time in a row. */
export function guessLetter(r: Round, random: Random = Math.random): Letter {
  const two = r.last.filter(p => p.q !== r.cur).slice(-2), no = two.length === 2 && two[0].a === two[1].a ? two[0].a : -1;
  return pick(FOUR.filter(a => a < r.choices[r.cur] && a !== no), random);
}
/** When the wheel invites the next time. */
export const planInvite = (r: Round, random: Random = Math.random) => { r.inviteAt = built(r) + 4 + Math.floor(random() * 3); };
export const mayInvite = (r: Round, done: number) => done >= r.inviteAt && done < r.answers.length - 3;

/** Quick taps on next and back within five seconds. */
export const tapped = (r: Round, now: number) => { r.taps = [...r.taps.filter(t => now - t < 5000), now]; };
/** Every question left without an answer is noticed, each time in other words: which of the six lines, or "fast". */
export function skipped(r: Round, turn: number): number | "fast" {
  const n = ++r.skips;
  if (r.taps.length > 4 && n % 4 === 0) { r.taps = []; return "fast"; }
  return n === 1 ? turn % 2 : 2 + (n - 2) % 4;
}

/* ---------- turning a wheel with n spokes ---------- */
export const spokeOnTop = (rot: number, n: number) => ((Math.round(-rot * n / 360) % n) + n) % n;
/** The rotation that brings a spoke to the top by the shortest way. */
export const turnTo = (rot: number, q: number, n: number) => rot + ((-q * 360 / n - rot) % 360 + 540) % 360 - 180;
/** The same, but at least half a round further on. */
export const spinTo = (rot: number, q: number, n: number) => { const way = ((-q * 360 / n - rot) % 360 - 360) % 360; return rot + (way > -150 ? way - 360 : way); };
/** Heavy as stone: slow to start, slow to stop. */
export const stoneEase = (t: number) => t < .3 ? t * t / .3 : 1 - (1 - t) * (1 - t) / .7;
