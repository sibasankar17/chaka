// The sounds of the game, by what they are for. A quiz may bring its own (look.ts); these are made on the phone.
import { at, bandStart, near, noise, on, sine, string } from "./audio";
import look from "virtual:look";

/** t: seconds from now. */
export interface Sounds {
  /** The note of each question, one after the other a melody. */
  tune: readonly number[];
  note(i: number, t?: number, vol?: number): void;
  /** Wood: a tap, a question passing by. */
  knock(t?: number, vol?: number): void;
  /** An answer is carved in. */
  chisel(t?: number): void;
  /** Something small and bright: a lamp is lit, somebody has come. */
  small(t?: number, vol?: number): void;
  bell(t?: number, vol?: number): void;
  /** The last seconds of a countdown. */
  drum(t?: number, vol?: number): void;
  /** It begins; half is done. */
  call(t?: number): void;
  /** Every question is answered. */
  done(): void;
  /** Something is missing. */
  nudge(): void;
  /** The answers have been sent; the winners. */
  blessing(): void;
  /** Music for the race; it can be stopped. */
  race(seconds: number): void;
}

const knock = (t = 0, vol = .5) => { const c = on(); if (!c) return; const w = at(c, t); vol *= 2; sine(c, near(610), w, vol * .6, .07); sine(c, near(1180), w, vol * .25, .04); noise(c, w, vol * .5, .03, 1500, 1.5); };
const bell = (t = 0, vol = .2) => { const c = on(); if (!c) return; const w = at(c, t); for (const [r, v, l] of [[1, 1, 2.6], [2, .5, 1.5], [3.01, .22, .7]]) sine(c, 523 * r, w, vol * v, l); };
const drum = (t = 0, vol = .6) => { const c = on(); if (!c) return; const w = at(c, t); sine(c, 150, w, vol, .4, { end: 90 }); noise(c, w, vol * .12, .03, 700); };
const run = (notes: number[], gap: number, vol = .4) => notes.forEach((n, i) => string(n, i * gap, vol));
const plain: Sounds = {
  tune: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], note: string, knock, bell, drum,
  chisel: (t = 0) => { const c = on(); if (!c) return; const w = at(c, t); sine(c, near(720), w, .5, .08); noise(c, w, .9, .04, 3400, 2); },
  small: (t = 0, vol = .1) => { const c = on(); if (!c) return; const w = at(c, t); sine(c, 2093, w, vol, .9); sine(c, 3340, w, vol * .5, .5); },
  call: () => run([0, 2, 4, 5], .12), done: () => { bell(.1); run([0, 2, 3, 5, 7], .13); }, nudge: () => run([3, 1], .17), blessing: () => { bell(); run([0, 2, 3, 5, 7, 5, 7, 10], .2); },
  race: len => { const c = on(); if (!c) return; const g = bandStart(c, .7); for (let i = 0; i * .3 < len; i++) { const w = at(c, i * .3); sine(c, i % 4 ? 220 : 150, w, .4, .25, { to: g, end: 110 }); } },
};
export const sounds: Sounds = look.sounds ?? plain;
