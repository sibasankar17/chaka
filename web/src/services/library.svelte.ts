// Weak signal: every voice and picture is fetched in the background and kept on the phone.
import type { Voice } from "../../../engine/quiz";
import { quiz } from "../handed";
import { thrifty } from "./env";
import { settings } from "./settings.svelte";

// every file has its own version in its address, so only what really changed is fetched again
const VOICES = VOICE_V, ART = ART_V;
export const artUrl = (n: string) => `art/${n}.webp?v=${ART[n]}`;      // the service worker serves it from the phone once it is kept
const clipUrl = (key: string) => `voice/${key}.mp3?v=${VOICES[key]}`, effectUrl = (name: string) => `snd/${name}.mp3?v=${VOICES[name]}`;
export const CLIPS = quiz.voices?.clips ?? [], SPEAKERS = quiz.voices?.speakers ?? [], PICTURES = [...quiz.pictures?.more ?? [], ...quiz.pictures?.story ?? []];

/** Opens a box of this quiz and throws out what is no longer in use. */
async function box(kind: string, inUse: readonly string[]): Promise<Cache | null> {
  try {
    const c = await caches.open(quiz.storage + kind), all = new Set(inUse.map(u => new URL(u, location.href).href));
    for (const r of await c.keys()) if (!all.has(r.url)) void c.delete(r);
    return c;
  } catch { return null; }
}
async function fetchKept(cache: Cache | null, url: string, ms: number): Promise<Blob> {
  const old = await cache?.match(url).catch(() => undefined); if (old) return old.blob();
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(url);
  const b = await r.blob(); await cache?.put(url, new Response(b, { headers: { "content-type": b.type } })).catch(() => {}); return b;
}

class Library {
  /** Blob address of every clip on the phone, by "f/01". */
  readonly clips = new Map<string, string>();
  readonly pictures = new Set<string>();
  /** Goes up with every clip that arrives, so that the settings can show how far it is. */
  private arrived = $state(0);
  private readonly opened = box("voice", [...SPEAKERS.flatMap(v => CLIPS.map(n => clipUrl(`${v}/${n}`))), ...quiz.effects.map(effectUrl)]); private voices: Cache | null = null; private busy = new Set<string>(); private fails = 0; private urgent: string | null = null;

  get speaker(): Voice { return settings.voice || SPEAKERS[0] || "f"; }
  /** The first clip of all: a short one, played silently to unlock the voice. */
  get first() { return CLIPS.length ? `${this.speaker}/${CLIPS[0]}` : null; }
  have(v: Voice) { void this.arrived; return CLIPS.filter(n => this.clips.has(v + "/" + n)).length; }
  get share() { return CLIPS.length ? this.have(this.speaker) / CLIPS.length : 1; }
  /** Where to play a clip from. One that is not here yet is fetched before all others. */
  source(key: string) { const u = this.clips.get(key); if (!u) { this.urgent = key; void this.stock(); } return u ?? clipUrl(key); }

  async start() {
    this.voices = await this.opened; void this.stock(); void this.stock(); setTimeout(() => this.stockPictures(), 1500);
    addEventListener("online", () => { this.fails = 0; void this.stock(); void this.stock(); });
  }
  effects() { return quiz.effects.map(name => [name, this.opened.then(c => fetchKept(c, effectUrl(name), 45000))] as const); }

  private next(): string | undefined {
    const u = this.urgent; this.urgent = null; if (u && !this.clips.has(u) && !this.busy.has(u)) return u;
    const first = this.speaker;
    for (const v of thrifty() ? [first] : [first, ...SPEAKERS.filter(v => v !== first)]) for (const n of CLIPS) { const k = `${v}/${n}`; if (!this.clips.has(k) && !this.busy.has(k)) return k; }
  }
  /** Two at a time; after a failure it waits longer and longer. */
  async stock() {
    if (this.busy.size >= 2) return; const k = this.next(); if (!k) return; this.busy.add(k);
    try { this.clips.set(k, URL.createObjectURL(await fetchKept(this.voices, clipUrl(k), 45000))); this.arrived++; this.fails = 0; } catch { this.fails++; }
    this.busy.delete(k); setTimeout(() => this.stock(), this.fails ? Math.min(30000, 1500 * 2 ** this.fails) : 0);
  }
  private async stockPictures() {
    const c = await box("art", PICTURES.map(artUrl));
    for (const n of PICTURES) {
      if (this.pictures.has(n)) continue;
      try { if (thrifty() && !await c?.match(artUrl(n))) continue; await fetchKept(c, artUrl(n), 45000); this.pictures.add(n); } catch { setTimeout(() => this.stockPictures(), 15000); return; }
    }
  }
}
export const library = new Library();
