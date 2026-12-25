// The way through the game: the entrance, the screens, the phone's Back button.
import look from "virtual:look";
import { isEmpty } from "../../../engine/round";
import { N } from "../facts";
import { calm } from "../services/env";
import { bandStop } from "../services/audio";
import { screen as phone } from "../services/screen.svelte";
import { settings } from "../services/settings.svelte";
import { sounds } from "../services/sound";
import { narrator } from "../services/voice.svelte";
import { asking, at, round, ui, type Screen } from "./state.svelte";
import { unsay } from "./say.svelte";
import { closeStory, tease } from "./story.svelte";
import * as P from "./play.svelte";
import { board, leaveBoard, live } from "./board.svelte";
import { canPlay, canRoll, person, place, play } from "./event.svelte";

/** In the address, `place` has the quiz's own name for it. */
export const PLACE = look.placeName ?? "place";
const named = (s: string) => s === PLACE ? "place" : s, OPENS = look.gateOpens ?? 300;
const NAMES: readonly string[] = ON_TOGETHER ? ["lobby", "build", "place", "board", "own"] : ["build", "own"];

export function show(s: Screen) {
  ui.half = null; unsay(); P.uninvite(); if (ON_TOGETHER && s === "build" && !canRoll()) s = "lobby"; if (!ON_TOGETHER && s === "own" && P.done() < N) s = "build";
  if (ON_TOGETHER) board.again = s === "board" && board.raced && at("own"); closeStory(); bandStop(); ui.screen = s; scrollTo(0, 0);
  if (ON_TOGETHER) { if (s === "board") live(); else leaveBoard(); }
  history.replaceState(history.state, "", "#/" + (s === "place" ? PLACE : s));
  if (s === "build") P.carve(); if (s === "own" && ON_TOGETHER) { board.pick = -1; board.own(); }
}

/* ---------- the entrance ---------- */
let since = 0, opening = 0;
export function openGate(on: boolean) {
  clearTimeout(opening); ui.passing = false; ui.gate = on; if (on) { ui.prefs = false; closeStory(); since = Date.now(); } else if (at("build")) P.carve(); void phone.stay();
}
/** Through the entrance. `tapped`: by a finger, so the phone allows sound and full screen now. The whole picture is the
 *  button, but a double tap on the home button must not lead in again (`sure`: it was the button itself). */
export function enter(tapped = false, sure = true) {
  if (!ui.gate || ui.passing || !sure && Date.now() - since < 800) return;
  if (tapped && phone.canFill && settings.full && !phone.full) void phone.fill(true);
  history.pushState({ inside: 1 }, ""); if (ON_TOGETHER) show("lobby"); sounds.call(0); sounds.bell(.5, .12); if (tapped && ON_VOICES) narrator.unlock();
  ui.passing = true;
  opening = window.setTimeout(() => {
    openGate(false); if (ON_TOGETHER) { if (at("lobby") && person.now.name && canPlay()) play(); } else { show("build"); P.begin(); }                  // somebody we know goes straight into the game
  }, calm ? 300 : OPENS);
}
/** From anywhere to the lobby; from the lobby to the entrance. */
export function home() {
  if (ON_TOGETHER && !at("lobby")) { const mid = asking() && !isEmpty(round); show("lobby"); if (mid) void tease("back", 3000); return; }
  if ((history.state as { inside?: 1 } | null)?.inside) return history.back();
  history.replaceState({ front: 1 }, ""); bandStop(); openGate(true);
}
export function startFlow() {
  addEventListener("popstate", e => {
    const s = (e.state ?? {}) as { front?: 1; inside?: 1 }; if (s.front) { bandStop(); ui.roll = null; openGate(true); } else if (s.inside) { openGate(false); if (at("build")) P.begin(); }
  });
  phone.wanted = () => !ui.gate; phone.start(); P.recall();
  const h = named(location.hash.replace(/^#\/?/, "")), known = NAMES.includes(h), front = !!(history.state as { front?: 1 } | null)?.front || !location.hash;
  if (front) { history.replaceState({ front: 1 }, ""); openGate(true); }
  show(known ? h as Screen : ON_TOGETHER ? "lobby" : "build"); if (at("build") && P.done() === N) P.finish(true); if (ON_TOGETHER) place.settle();
}
/** A quiz for one: from the last answer to the result, and from there to a new game. */
export const result = () => show("own");
export const playAgain = () => { P.anew(); show("build"); P.begin(); };
