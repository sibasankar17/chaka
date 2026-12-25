// What a quiz may bring of its own, besides its content. Everything has a default in the framework.
import type { Component } from "svelte";
import type { Sounds } from "./services/sound";

/** look.ts: drawings and sounds. It also imports the quiz's own colours (theme.css). */
export interface Look {
  sounds?: Sounds;
  /** Pictures laid over the wheel: its rim, and each broad and thin spoke. */
  wheel?: { rim: string; broad: string; thin: string };
  /** The flame beside a name in the lobby: SVG for the box "0 0 56 52". */
  lamp?: string;
  /** The band along the top of the page: SVG for the box "0 0 1600 26". */
  edge?: string;
  /** The picture behind the lobby: its name in public/art. On the page it is --dawn, and the body has the class "dawn". */
  dawn?: string;
}
/** Everything stays mounted; `hidden` says when it is not on show. `passing`: it is opening, for `gateOpens` milliseconds. Its button has the id "enter"
 *  and calls `enter` with the tap; a tap anywhere else on the picture says `sure: false`, so that a double tap on the home button does not lead in again. */
export interface GateProps { hidden: boolean; passing: boolean; enter: (tap?: Event, sure?: boolean) => void }
export interface PlaceProps { hidden: boolean }
/** screens.ts: whole screens. */
export interface Screens {
  /** The entrance, over the whole page. Default: ui/parts/Start.svelte. */
  Gate?: Component<GateProps>;
  /** How many milliseconds it takes to open. */
  gateOpens?: number;
  /** Where everybody's finished wheels are seen together, and its name in the address and the menu. */
  Place?: Component<PlaceProps>;
  placeName?: string;
}
