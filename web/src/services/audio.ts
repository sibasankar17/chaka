// What sounds are made of: the running context, its echo, and building blocks for instruments made on the phone.
// t is always seconds from now. Recordings (public/snd) are used once they have arrived.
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

/** The running context, or null while all sound is off. */
export function on(): AudioContext | null {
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
export const at = (c: AudioContext, t: number) => c.currentTime + .01 + t, near = (x: number) => x * (.97 + Math.random() * .06);
/** Five-note scale: Sa Re Ga Pa Dha. */
export const pitch = (i: number) => 220 * Math.pow(2, Math.floor(i / 5)) * [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3][(i % 5 + 5) % 5];
export function envelope(c: AudioContext, t: number, peak: number, len: number, attack = .004, to: AudioNode = hub) {
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g;
}
export function sine(c: AudioContext, f: number, t: number, peak: number, len: number, { to = hub as AudioNode, end = f, glide = .08 } = {}) {
  const o = c.createOscillator(); o.frequency.setValueAtTime(f, t); if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + glide);
  o.connect(envelope(c, t, peak, len, undefined, to)); o.start(t); o.stop(t + len + .05);
}
export function noise(c: AudioContext, t: number, peak: number, len: number, f: number, Q = 1, to: AudioNode = hub) {
  if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), p = c.createBiquadFilter(); s.buffer = hiss; s.loop = true; p.type = "bandpass"; p.frequency.value = f; p.Q.value = Q;
  s.connect(p).connect(envelope(c, t, peak, len, .002, to)); s.start(t, Math.random() * .8); s.stop(t + len + .05);
}
export function recording(c: AudioContext, name: string, t: number, vol: number, steady = false) {
  const b = recorded.get(name); if (!b) return false;
  const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = steady ? 1 : near(1); g.gain.value = vol; s.connect(g).connect(hub); s.start(at(c, t)); return true;
}
export interface Blow { wave: number[]; vol: number; attack: number; release: number; vib?: number; cut: number; breath: number; q?: number }
export function blow(c: AudioContext, points: [time: number, frequency: number][], { wave, vol, attack, release, vib = 0, cut, breath, q = 1 }: Blow) {
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), s = points[0][0], e = points[points.length - 1][0];
  o.setPeriodicWave(c.createPeriodicWave(new Float32Array(wave.length), new Float32Array(wave))); o.frequency.setValueAtTime(points[0][1], s); for (const [t, v] of points.slice(1)) o.frequency.linearRampToValueAtTime(v, t);
  const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, s); lg.gain.linearRampToValueAtTime(vib, s + (e - s) * .6); l.connect(lg).connect(o.detune); l.start(s); l.stop(e + .1);
  f.type = "lowpass"; f.frequency.setValueAtTime(cut * .35, s); f.frequency.linearRampToValueAtTime(cut, s + attack * 1.5);
  g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(vol, s + attack); g.gain.setValueAtTime(vol, Math.max(s + attack, e - release)); g.gain.linearRampToValueAtTime(.0001, e);
  o.connect(f).connect(g).connect(hub); o.start(s); o.stop(e + .1); noise(c, s, breath, e - s, points[0][1] * 3, q);
}
/** Plucked string. */
export function string(i: number, t = 0, vol = .55) {
  const c = on(); if (!c) return; const f = pitch(i), sr = c.sampleRate, n = Math.round(sr / f - .5); let b = strings.get(i + "/" + sr);
  if (!b) {
    b = c.createBuffer(1, sr * 2, sr); const d = b.getChannelData(0); let y = 0;
    for (let k = 0; k < n; k++) { y += ((Math.random() * 2 - 1) - y) * .6; d[k] = y; }
    for (let k = n + 1; k < d.length; k++) d[k] = .4985 * (d[k - n] + d[k - n - 1]);
    let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let k = 0; k < d.length; k++) d[k] *= .9 / m; strings.set(i + "/" + sr, b);
  }
  const s = c.createBufferSource(), g = c.createGain(), w = at(c, t), rate = f * (n + .5) / sr; s.buffer = b; s.playbackRate.setValueAtTime(rate * .965, w); s.playbackRate.linearRampToValueAtTime(rate, w + .07);
  g.gain.setValueAtTime(vol, w); g.gain.exponentialRampToValueAtTime(.001, w + 1.9); s.connect(g).connect(hub); s.start(w); s.stop(w + 1.95);
}
/** A piece of music that can be stopped: play everything into the node it gives. */
export function bandStart(c: AudioContext, vol: number): GainNode { bandStop(); const g = c.createGain(); g.gain.value = vol; g.connect(hub); band = g; return g; }
export function bandStop() { if (!band || !ac) return; const g = band; band = null; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, .12); setTimeout(() => g.disconnect(), 900); }
