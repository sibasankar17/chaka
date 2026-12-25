// What is on the screen now, and the wheel in the making. Everything here is only read by the components.
import { newRound } from "../../../engine/round";
import { SHAPE } from "../facts";

/** lobby: before and between games · build: the questions · place: everybody's wheels · board: the winners · own: a wheel looked at again */
export type Screen = "lobby" | "build" | "place" | "board" | "own";
export const ui = $state({
  screen: "" as Screen | "",
  gate: false, passing: false,                 // the entrance is shown; it is opening
  prefs: false,
  ready: false,                                // the wheel is full, or shown whole: no question on it
  half: null as { line: string; more: string } | null,
  roll: null as { answers: (number | null)[]; kept: boolean; guest: boolean } | null,
  form: false,                                 // the name form over the page
  petals: 0,                                   // goes up with every shower of petals
});
export const round = $state(newRound(SHAPE));
/** `loose`: turned by a finger or by itself, so it does not follow slowly. */
export const wheel = $state({ rot: 0, loose: false, held: false });

/** The wheel's guess hops over the answers before it stops: which one it is on. */
export const hop = $state({ on: false, a: -1 });

export const at = (s: Screen) => ui.screen === s;
/** A question is on show and can be played. */
export const asking = () => at("build") && !ui.ready;
export const petals = () => { ui.petals++; };
