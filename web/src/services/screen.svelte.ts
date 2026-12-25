// Keep the screen on, fill the screen.
import { settings } from "./settings.svelte";
interface Older { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> }
const doc = document as Document & Older, root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

class Screen {
  readonly canStay = !!navigator.wakeLock; readonly canFill = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  full = $state(false);
  lamp: WakeLockSentinel | null = null; private asking = false;
  /** Nothing to keep awake for while the entrance is shown. */
  wanted: () => boolean = () => true;

  start() {
    const look = () => { this.full = !!(doc.fullscreenElement || doc.webkitFullscreenElement); };
    for (const e of ["fullscreenchange", "webkitfullscreenchange"]) doc.addEventListener(e, look);
    // the phone lets go of the screen whenever the page is hidden, so ask again on return
    doc.addEventListener("visibilitychange", () => this.stay()); addEventListener("pointerup", () => { if (!this.lamp) void this.stay(); });
  }
  async stay(): Promise<void> {
    if (!this.canStay) return; const want = () => settings.awake && !doc.hidden && this.wanted();
    if (!want()) { const l = this.lamp; this.lamp = null; l?.release().catch(() => {}); return; }
    if (this.lamp || this.asking) return; this.asking = true;
    try {
      const l = this.lamp = await navigator.wakeLock.request("screen"); l.addEventListener("release", () => { if (this.lamp === l) this.lamp = null; });
      this.asking = false; if (!want()) return this.stay();
    } catch { this.asking = false; }
  }
  async fill(on: boolean) {
    try {
      if (on) await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen?.());
      else if (this.full) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    } catch { /* the phone said no */ }
  }
}
export const screen = new Screen();
