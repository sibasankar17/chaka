// What is on the screen now, and the answers so far. Everything here is only read by the components.
import { newRound } from "../../../engine/round";
import { SHAPE } from "../facts";

/** lobby: before and between games · build: the questions · place: everybody's finished answers · board: the winners · own: one's answers looked at again */
export type Screen = "lobby" | "build" | "place" | "board" | "own";
export const ui = $state({
  screen: "" as Screen | "",
  gate: false, passing: false,                 // the entrance is shown; it is opening
  prefs: false,
  ready: false,                                // everything is answered, and shown whole: no question beside it
  half: null as { line: string; more: string } | null,
  roll: null as { answers: (number | null)[]; kept: boolean; guest: boolean } | null,
  form: false,                                 // the name form over the page
  petals: 0,                                   // goes up with every shower of petals
});
export const round = $state(newRound(SHAPE));

/** The guess hops over the answers before it stops: which one it is on. */
export const hop = $state({ on: false, a: -1 });

export const at = (s: Screen) => ui.screen === s;
/** A question is on show and can be played: not behind the entrance, or behind the answers that have just been sent. */
export const asking = () => at("build") && !ui.ready && !ui.gate && !ui.roll;
export const petals = () => { ui.petals++; };
