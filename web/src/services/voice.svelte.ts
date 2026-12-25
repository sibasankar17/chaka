// One player for all spoken words: phones let it speak by itself once a tap has started it.
import { clipOf } from "../../../engine/quiz";
import { library } from "./library.svelte";
import { settings } from "./settings.svelte";

/** What is being said now. A story locks the board; a word does not. */
export interface Talk { story: boolean; end?: () => void }

/** So long a voice may be silent, because its clip does not come over a weak signal: then it gives up, and the board is free again. */
const SILENCE = 8000;

class Narrator {
  readonly player = new Audio();
  talk = $state.raw<Talk | null>(null);
  /** Called whenever the voice is stopped or has finished; null if it was silent already. */
  stopped: (t: Talk | null) => void = () => {};

  private quiet = 0;
  /** The voice has begun, or is going on. */
  private alive = () => { clearTimeout(this.quiet); if (this.talk) this.quiet = window.setTimeout(() => this.hush(), SILENCE); };

  constructor() { this.player.preload = "none"; this.player.ontimeupdate = this.alive; this.player.onended = this.player.onerror = () => this.hush(); }
  hush() { clearTimeout(this.quiet); const t = this.talk; if (t) { this.talk = null; this.player.pause(); t.end?.(); } this.stopped(t); }
  private play(key: string, t: Talk) {
    this.talk = t; this.alive(); this.player.dataset.file = key; this.player.src = library.source(key);
    this.player.play().catch(() => { if (this.talk === t) this.hush(); });
  }
  /** One spoken line; resolves when it ends, is cut short, or cannot play. */
  speak(name: string): Promise<boolean> {
    this.hush(); const key = settings.voice + "/" + name;
    if (!settings.voice || settings.muted || !library.clips.has(key)) return Promise.resolve(false);
    return new Promise(done => this.play(key, { story: false, end: () => done(true) }));
  }
  tell(q: number, from = 0) {
    this.hush(); if (!settings.voice) return; const t: Talk = { story: true };
    this.play(`${settings.voice}/${clipOf(q)}`, t);
    if (from > 0) this.player.addEventListener("loadedmetadata", () => { if (this.talk === t) this.player.currentTime = from; }, { once: true });
  }
  /** Inside a tap: a silent start, after which the phone lets it speak by itself. */
  unlock() {
    if (this.talk) return; const p = this.player, first = library.first; if (!first) return; p.muted = true; p.src = library.source(first);
    p.play().then(() => { if (!this.talk) p.pause(); }, () => {}).then(() => { p.muted = false; });
  }
  /** Seconds told and seconds in all. */
  get at() { return this.player.currentTime; }
  get left() { return this.player.duration - this.player.currentTime; }
}
export const narrator = new Narrator();
