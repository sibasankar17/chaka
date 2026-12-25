// Sound: temple and workshop. Wood, chisel and bell are recordings; everything else, and those three until they have
// arrived, is made here. No buzzers, beeps or drum rolls.
import type { Sounds } from "../../web/src/services/sound";
import { at, bandStart, blow, near, noise, on, pitch, recording, sine, string } from "../../web/src/services/audio";

/** Answering all the questions plays this melody on the veena. */
const TUNE = [0, 1, 2, 3, 2, 3, 4, 5, 4, 5, 6, 7, 6, 5, 4, 3, 4, 3, 2, 3, 2, 1, 2, 0];
/** Wooden spoke. */
function knock(t = 0, vol = .5) { const c = on(); if (!c || recording(c, "wood", t, vol * 1.6)) return; const w = at(c, t); vol *= 2; sine(c, near(610), w, vol * .6, .07); sine(c, near(1180), w, vol * .25, .04); noise(c, w, vol * .5, .03, 1500, 1.5); }
/** Mallet, chisel, stone chips. */
function chisel(t = 0) { const c = on(); if (!c || recording(c, "stone", t, .86)) return; const w = at(c, t); sine(c, near(720), w, .6, .09); noise(c, w, 1.2, .045, 3400, 2); sine(c, near(2950), w, .14, .16); noise(c, w + .05, .2, .16, 5200, .8); }
/** Mardala, bass side. */
function ge(t = 0, vol = .75, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t); sine(c, 175, w, vol, .5, { to, end: 98, glide: .09 }); sine(c, 350, w, vol * .35, .22, { to, end: 205, glide: .07 }); noise(c, w, vol * .12, .03, 700, 1, to); }
/** Mardala, treble side. */
function ta(t = 0, vol = .4, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t), f = near(392); for (const [r, v, l] of [[1, 1, .2], [2, .5, .14], [3.02, .28, .09]]) sine(c, f * r, w, vol * v, l, { to }); noise(c, w, vol * .5, .018, 2600, 1, to); }
/** Small brass cymbals. */
function gini(t = 0, vol = .1, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t); for (const [f, v, l] of [[2093, 1, 1.3], [2121, .8, 1.2], [3340, .6, .8], [4870, .4, .5], [6620, .2, .25]]) sine(c, f, w, vol * v, l, { to }); }
/** Temple bell. */
function ghanta(t = 0, vol = .2) {
  const c = on(); if (!c || recording(c, "bell", t, vol * 2.2, true)) return; const w = at(c, t);
  for (const [r, v, l] of [[.5, .5, 4], [1, 1, 3.4], [1.004, .7, 3.4], [1.19, .55, 2.6], [1.5, .35, 2], [2, .5, 1.7], [2.52, .3, 1.1], [3.01, .22, .8], [4.17, .14, .45]]) sine(c, 440 * r, w, vol * v, l); noise(c, w, vol * .5, .02, 3000);
}
function conch(t = 0) { const c = on(); if (!c) return; const w = at(c, t); blow(c, [[w, 214], [w + .45, 277], [w + 2.1, 280], [w + 2.7, 262]], { wave: [0, 1, .62, .5, .3, .2, .13, .08, .05], vol: .24, attack: .4, release: .6, vib: 9, cut: 1500, breath: .05 }); }
function flute(list: [number, number][], t = 0) {
  const c = on(); if (!c) return; let w = at(c, t);
  for (const [i, len] of list) { const f = pitch(i + 5); blow(c, [[w, f * .955], [w + .07, f], [w + len, f]], { wave: [0, 1, .22, .1, .03], vol: .17, attack: .06, release: Math.min(.14, len * .4), vib: 14, cut: 3200, breath: .018, q: 2 }); w += len * .94; }
}

/* ---------- pieces ---------- */
/** Mardala and gini, eight steps to a round. */
function procession(len: number) {
  const c = on(); if (!c) return; const g = bandStart(c, .85), s = .18;
  for (let i = 0; i * s < len; i++) { const k = i % 8, t = i * s; if (k === 0 || k === 4 || k === 5 && i % 16 > 8) ge(t, k ? .5 : .7, g); if ([2, 3, 6, 7].includes(k)) ta(t, k === 6 ? .38 : .24, g); if (k % 4 === 0) gini(t, k ? .05 : .08, g); }
}
const done = () => { ghanta(.1); [0, 2, 3, 5, 7].forEach((n, i) => string(n, .15 + i * .13, .4)); };
const nudge = () => { string(3, 0, .4); string(1, .17, .4); };
const blessing = () => { conch(0); ghanta(.25, .13); flute([[3, .32], [4, .32], [5, .7], [4, .3], [3, .32], [2, .32], [3, 1.1]], 2.3); [2.3, 2.95, 3.6, 4.25].forEach(t => { ge(t, .4); ta(t + .33, .2); gini(t, .05); }); };

export const sounds: Sounds = { tune: TUNE, note: string, knock, chisel, small: gini, bell: ghanta, drum: ge, call: conch, done, nudge, blessing, race: procession };
