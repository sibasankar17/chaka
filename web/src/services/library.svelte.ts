// Weak signal: every voice and picture is fetched in the background and kept on the phone.
import { CLIPS, EFFECTS, PICTURES, type Voice } from "../../../data/clips";
import { ART_VERSION, VOICE_VERSION, thrifty } from "./env";
import { settings } from "./settings.svelte";

export const artUrl = (n: string) => `art/${n}.webp?v=${ART_VERSION}`;      // the service worker serves it from the phone once it is kept
const clipUrl = (key: string) => `voice/${key}.mp3?v=${VOICE_VERSION}`;
type Speaker = Exclude<Voice, "">;

/** Opens this version's box and throws older ones away. */
async function box(kind: string, version: string): Promise<Cache | null> {
  try {
    const c = await caches.open(`${kind}-${version}`);
    for (const k of await caches.keys()) if (k.startsWith(kind + "-") && k !== `${kind}-${version}`) void caches.delete(k);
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
  private readonly opened = box("voice", VOICE_VERSION); private voices: Cache | null = null; private busy = new Set<string>(); private fails = 0; private urgent: string | null = null;

  get speaker(): Speaker { return settings.voice || "f"; }
  have(v: Speaker) { void this.arrived; return CLIPS.filter(n => this.clips.has(v + "/" + n)).length; }
  get share() { return this.have(this.speaker) / CLIPS.length; }
  /** Where to play a clip from. One that is not here yet is fetched before all others. */
  source(key: string) { const u = this.clips.get(key); if (!u) { this.urgent = key; void this.stock(); } return u ?? clipUrl(key); }

  async start() {
    this.voices = await this.opened; void this.stock(); void this.stock(); setTimeout(() => this.stockPictures(), 1500);
    addEventListener("online", () => { this.fails = 0; void this.stock(); void this.stock(); });
  }
  effects() { return EFFECTS.map(name => [name, this.opened.then(c => fetchKept(c, `snd/${name}.mp3?v=${VOICE_VERSION}`, 45000))] as const); }

  private next(): string | undefined {
    const u = this.urgent; this.urgent = null; if (u && !this.clips.has(u) && !this.busy.has(u)) return u;
    const first = this.speaker;
    for (const v of thrifty() ? [first] : [first, first === "f" ? "m" : "f"]) for (const n of CLIPS) { const k = `${v}/${n}`; if (!this.clips.has(k) && !this.busy.has(k)) return k; }
  }
  /** Two at a time; after a failure it waits longer and longer. */
  async stock() {
    if (this.busy.size >= 2) return; const k = this.next(); if (!k) return; this.busy.add(k);
    try { this.clips.set(k, URL.createObjectURL(await fetchKept(this.voices, clipUrl(k), 45000))); this.arrived++; this.fails = 0; } catch { this.fails++; }
    this.busy.delete(k); setTimeout(() => this.stock(), this.fails ? Math.min(30000, 1500 * 2 ** this.fails) : 0);
  }
  private async stockPictures() {
    const c = await box("art", ART_VERSION);
    for (const n of PICTURES) {
      if (this.pictures.has(n)) continue;
      try { if (thrifty() && !await c?.match(artUrl(n))) continue; await fetchKept(c, artUrl(n), 45000); this.pictures.add(n); } catch { setTimeout(() => this.stockPictures(), 15000); return; }
    }
  }
}
export const library = new Library();
