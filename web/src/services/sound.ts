// Sound: temple and workshop. Wood, chisel and bell are recordings; everything else, and those three until they have
// arrived, is made here. No buzzers, beeps or drum rolls.
import { library } from "./library.svelte";
import { settings } from "./settings.svelte";

let ac: AudioContext | null = null, hub: GainNode, hiss: AudioBuffer | undefined, band: GainNode | null = null;
const recorded = new Map<string, AudioBuffer>(), strings = new Map<string, AudioBuffer>();
let unlocked: (c: AudioContext) => void; const ready = new Promise<AudioContext>(r => { unlocked = r; });

/** Phones allow sound only after a touch. */
export function startSound() {
  addEventListener("pointerup", () => { on(); }, { once: true });
  document.addEventListener("visibilitychange", () => { if (ac && !settings.muted) void (document.hidden ? ac.suspend() : ac.resume()); });
  for (const [name, blob] of library.effects()) blob.then(async b => { const bytes = await b.arrayBuffer(); recorded.set(name, await (await ready).decodeAudioData(bytes)); }).catch(() => {});
}
export function mute(off: boolean) { settings.muted = off; if (ac) void (off ? ac.suspend() : ac.resume()); }

function on(): AudioContext | null {
  if (settings.muted) return null;
  ac ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ac.state === "suspended") ac.resume().catch(() => {});
  if (!hub) hall(ac);
  return ac;
}
/** A stone hall: every sound goes out dry, and again through an echo. */
function hall(c: AudioContext) {
  unlocked(c); const n = c.sampleRate * 2.6 | 0, b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((Math.random() * 2 - 1) - y) * (.55 - .42 * t); d[i] = y * Math.pow(1 - t, 3.2); } }
  hub = c.createGain(); const out = c.createDynamicsCompressor(), r = c.createConvolver(), w = c.createGain();
  out.threshold.value = -14; out.ratio.value = 6; r.buffer = b; w.gain.value = .34; hub.gain.value = .8;
  hub.connect(out); hub.connect(r).connect(w).connect(out); out.connect(c.destination);
}

/* ---------- building blocks; c is the running context ---------- */
const at = (c: AudioContext, t: number) => c.currentTime + .01 + t, near = (x: number) => x * (.97 + Math.random() * .06);
/** Five-note scale: Sa Re Ga Pa Dha. */
const note = (i: number) => 220 * Math.pow(2, Math.floor(i / 5)) * [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3][(i % 5 + 5) % 5];
function envelope(c: AudioContext, t: number, peak: number, len: number, attack = .004, to: AudioNode = hub) {
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g;
}
function sine(c: AudioContext, f: number, t: number, peak: number, len: number, { to = hub as AudioNode, end = f, glide = .08 } = {}) {
  const o = c.createOscillator(); o.frequency.setValueAtTime(f, t); if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + glide);
  o.connect(envelope(c, t, peak, len, undefined, to)); o.start(t); o.stop(t + len + .05);
}
function noise(c: AudioContext, t: number, peak: number, len: number, f: number, Q = 1, to: AudioNode = hub) {
  if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), p = c.createBiquadFilter(); s.buffer = hiss; s.loop = true; p.type = "bandpass"; p.frequency.value = f; p.Q.value = Q;
  s.connect(p).connect(envelope(c, t, peak, len, .002, to)); s.start(t, Math.random() * .8); s.stop(t + len + .05);
}
function recording(c: AudioContext, name: string, t: number, vol: number) {
  const b = recorded.get(name); if (!b) return false;
  const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = name === "bell" ? 1 : near(1); g.gain.value = vol; s.connect(g).connect(hub); s.start(at(c, t)); return true;
}
interface Blow { wave: number[]; vol: number; attack: number; release: number; vib?: number; cut: number; breath: number; q?: number }
function blow(c: AudioContext, points: [time: number, frequency: number][], { wave, vol, attack, release, vib = 0, cut, breath, q = 1 }: Blow) {
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), s = points[0][0], e = points[points.length - 1][0];
  o.setPeriodicWave(c.createPeriodicWave(new Float32Array(wave.length), new Float32Array(wave))); o.frequency.setValueAtTime(points[0][1], s); for (const [t, v] of points.slice(1)) o.frequency.linearRampToValueAtTime(v, t);
  const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, s); lg.gain.linearRampToValueAtTime(vib, s + (e - s) * .6); l.connect(lg).connect(o.detune); l.start(s); l.stop(e + .1);
  f.type = "lowpass"; f.frequency.setValueAtTime(cut * .35, s); f.frequency.linearRampToValueAtTime(cut, s + attack * 1.5);
  g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(vol, s + attack); g.gain.setValueAtTime(vol, Math.max(s + attack, e - release)); g.gain.linearRampToValueAtTime(.0001, e);
  o.connect(f).connect(g).connect(hub); o.start(s); o.stop(e + .1); noise(c, s, breath, e - s, points[0][1] * 3, q);
}

/* ---------- the instruments: t seconds from now ---------- */
/** Plucked string. */
export function veena(i: number, t = 0, vol = .55) {
  const c = on(); if (!c) return; const f = note(i), sr = c.sampleRate, n = Math.round(sr / f - .5); let b = strings.get(i + "/" + sr);
  if (!b) {
    b = c.createBuffer(1, sr * 2, sr); const d = b.getChannelData(0); let y = 0;
    for (let k = 0; k < n; k++) { y += ((Math.random() * 2 - 1) - y) * .6; d[k] = y; }
    for (let k = n + 1; k < d.length; k++) d[k] = .4985 * (d[k - n] + d[k - n - 1]);
    let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let k = 0; k < d.length; k++) d[k] *= .9 / m; strings.set(i + "/" + sr, b);
  }
  const s = c.createBufferSource(), g = c.createGain(), w = at(c, t), rate = f * (n + .5) / sr; s.buffer = b; s.playbackRate.setValueAtTime(rate * .965, w); s.playbackRate.linearRampToValueAtTime(rate, w + .07);
  g.gain.setValueAtTime(vol, w); g.gain.exponentialRampToValueAtTime(.001, w + 1.9); s.connect(g).connect(hub); s.start(w); s.stop(w + 1.95);
}
/** Answering all 24 plays this melody. */
export const TUNE = [0, 1, 2, 3, 2, 3, 4, 5, 4, 5, 6, 7, 6, 5, 4, 3, 4, 3, 2, 3, 2, 1, 2, 0];
/** Wooden spoke. */
export function knock(t = 0, vol = .5) { const c = on(); if (!c || recording(c, "wood", t, vol * 1.6)) return; const w = at(c, t); vol *= 2; sine(c, near(610), w, vol * .6, .07); sine(c, near(1180), w, vol * .25, .04); noise(c, w, vol * .5, .03, 1500, 1.5); }
/** Mallet, chisel, stone chips. */
export function chisel(t = 0) { const c = on(); if (!c || recording(c, "stone", t, .86)) return; const w = at(c, t); sine(c, near(720), w, .6, .09); noise(c, w, 1.2, .045, 3400, 2); sine(c, near(2950), w, .14, .16); noise(c, w + .05, .2, .16, 5200, .8); }
/** Mardala, bass side. */
export function ge(t = 0, vol = .75, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t); sine(c, 175, w, vol, .5, { to, end: 98, glide: .09 }); sine(c, 350, w, vol * .35, .22, { to, end: 205, glide: .07 }); noise(c, w, vol * .12, .03, 700, 1, to); }
/** Mardala, treble side. */
function ta(t = 0, vol = .4, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t), f = near(392); for (const [r, v, l] of [[1, 1, .2], [2, .5, .14], [3.02, .28, .09]]) sine(c, f * r, w, vol * v, l, { to }); noise(c, w, vol * .5, .018, 2600, 1, to); }
/** Small brass cymbals. */
export function gini(t = 0, vol = .1, to?: AudioNode) { const c = on(); if (!c) return; const w = at(c, t); for (const [f, v, l] of [[2093, 1, 1.3], [2121, .8, 1.2], [3340, .6, .8], [4870, .4, .5], [6620, .2, .25]]) sine(c, f, w, vol * v, l, { to }); }
/** Temple bell. */
export function ghanta(t = 0, vol = .2) {
  const c = on(); if (!c || recording(c, "bell", t, vol * 2.2)) return; const w = at(c, t);
  for (const [r, v, l] of [[.5, .5, 4], [1, 1, 3.4], [1.004, .7, 3.4], [1.19, .55, 2.6], [1.5, .35, 2], [2, .5, 1.7], [2.52, .3, 1.1], [3.01, .22, .8], [4.17, .14, .45]]) sine(c, 440 * r, w, vol * v, l); noise(c, w, vol * .5, .02, 3000);
}
export function conch(t = 0) { const c = on(); if (!c) return; const w = at(c, t); blow(c, [[w, 214], [w + .45, 277], [w + 2.1, 280], [w + 2.7, 262]], { wave: [0, 1, .62, .5, .3, .2, .13, .08, .05], vol: .24, attack: .4, release: .6, vib: 9, cut: 1500, breath: .05 }); }
function flute(list: [number, number][], t = 0) {
  const c = on(); if (!c) return; let w = at(c, t);
  for (const [i, len] of list) { const f = note(i + 5); blow(c, [[w, f * .955], [w + .07, f], [w + len, f]], { wave: [0, 1, .22, .1, .03], vol: .17, attack: .06, release: Math.min(.14, len * .4), vib: 14, cut: 3200, breath: .018, q: 2 }); w += len * .94; }
}

/* ---------- pieces ---------- */
/** Mardala and gini, eight steps to a round. */
export function procession(len: number) {
  const c = on(); if (!c) return; stopBand(); const g = c.createGain(), s = .18; g.gain.value = .85; g.connect(hub); band = g;
  for (let i = 0; i * s < len; i++) { const k = i % 8, t = i * s; if (k === 0 || k === 4 || k === 5 && i % 16 > 8) ge(t, k ? .5 : .7, g); if ([2, 3, 6, 7].includes(k)) ta(t, k === 6 ? .38 : .24, g); if (k % 4 === 0) gini(t, k ? .05 : .08, g); }
}
export function stopBand() { if (!band || !ac) return; const g = band; band = null; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, .12); setTimeout(() => g.disconnect(), 900); }
export const wheelDone = () => { ghanta(.1); [0, 2, 3, 5, 7].forEach((n, i) => veena(n, .15 + i * .13, .4)); };
export const nudge = () => { veena(3, 0, .4); veena(1, .17, .4); };
export const blessing = () => { conch(0); ghanta(.25, .13); flute([[3, .32], [4, .32], [5, .7], [4, .3], [3, .32], [2, .32], [3, 1.1]], 2.3); [2.3, 2.95, 3.6, 4.25].forEach((t, i) => { ge(t, .4); ta(t + .33, .2); gini(t, .05); }); };
