// What a quiz may bring of its own, besides its content. Everything has a default in the framework.
import type { Component } from "svelte";
import type { Sounds } from "./services/sound";

/** look.ts: drawings and sounds. It also imports the quiz's own colours (theme.css). */
export interface Look {
  sounds?: Sounds;
  /** Pictures laid over the wheel: its rim, and each broad and thin spoke. */
  wheel?: { rim: string; broad: string; thin: string };
  /** The picture beside a name in the lobby: SVG inside "0 0 56 52". */
  lamp?: string;
  /** The band over the page: SVG inside "0 0 1600 26". */
  edge?: string;
}
/** screens.ts: whole screens. */
export interface Screens {
  /** Before the game: shows itself, and calls `go` when somebody comes in; `inside` when its show is over. */
  Gate?: Component<{ leaving: boolean }>;
  /** Milliseconds the gate needs to let somebody through. */
  gateShow?: number;
  /** Where everybody's finished wheels are seen together. */
  Place?: Component;
}
