// Help for somebody who is stuck: after a while the quiz makes a guess, and there is a friendly word.
import { HELP_AFTER, guessLetter, openOthers } from "../../../engine/round";
import { firstLine } from "../../../engine/text";
import type { Letter } from "../../../engine/rules";
import { SHAPE, W } from "../facts";
import { buzz, calm } from "../services/env";
import { sounds } from "../services/sound";
import { narrator } from "../services/voice.svelte";
import { asking, at, hop, round, ui } from "./state.svelte";
import { say } from "./say.svelte";
import * as S from "./story.svelte";
import { invite } from "./play.svelte";
import { typing } from "./event.svelte";

/** Seconds: until the guess, and until each reminder. */
export const after = { guess: HELP_AFTER, idle: [25, 50, 80, 120] };

/** The help clock is running for the question on show. */
export const counting = () => ON_HELP && asking() && !ui.form && !ui.prefs && round.answers[round.cur] == null && round.carved[round.cur];
export const left = () => Math.max(0, Math.ceil(after.guess - round.spent[round.cur]));
export const share = () => round.guess[round.cur] != null ? 100 : left() / after.guess * 100;

/** A pure guess: nobody's phone knows the answers. */
export function guess() {
  const q = round.cur, a = guessLetter(round), n = SHAPE.choices[q], end = calm ? 0 : 3 * n + a; let i = 0; hop.on = true;
  const step = () => {
    hop.a = -1; if (!hop.on || round.cur !== q || round.answers[q] != null || !at("build")) { hop.on = false; return; }
    if (i >= end) { hop.on = false; round.guess[q] = a; if (!narrator.talk) remind(5); return; }
    hop.a = i % n as Letter; sounds.knock(0, .3); i++; setTimeout(step, 70 + i * 9);
  };
  step();
}
export function remind(i: number) { S.hush(); say(i === 5 ? firstLine(W.help.nudge[5]) : W.help.nudge[i], 5200); buzz(80); void S.speak("n" + (i + 1)); }

let still = Date.now(), nudged = 0, where = "";
/** Somebody is there: the reminders begin again. */
export const stirred = () => { still = Date.now(); nudged = 0; };
/** Where somebody may have stopped. */
const place = () => document.hidden || ui.prefs || ui.gate || ui.form || ui.roll ? "" : at("build") ? ui.ready ? "ready" : "q" + round.cur : ON_TOGETHER && typing() ? "name" : "";
function look() {
  const here = place(); if (here !== where || S.telling() || S.reading()) { if (here !== where) nudged = 0; where = here; still = Date.now(); return; }   // a new place, or a story
  if (narrator.talk) return;                             // a word of the game itself: the time goes on
  if (!here || nudged >= (here === "name" ? 1 : here === "ready" ? 2 : 4) || Date.now() - still < after.idle[nudged] * 1000) return;
  const q = round.cur, open = here[0] === "q"; if (hop.on || open && round.answers[q] != null) return;
  const n = nudged++, hint = open && !round.heard[q] && !S.held(q) && S.hasStory(q); if (hint) S.story.call = true;
  if (open && n === 2 && openOthers(round) > 1 && invite(2)) return;
  remind(here === "name" ? 4 : here === "ready" ? 3 : n > 1 ? 2 : n === 0 && hint ? 0 : 1);
}
export function startHelp() {
  if (!ON_HELP) return;
  setInterval(() => { if (!counting() || narrator.talk || S.reading() || document.hidden || hop.on || round.guess[round.cur] != null) return; round.spent[round.cur] += .25; if (round.spent[round.cur] >= after.guess) guess(); }, 250);
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, stirred, true);
  setInterval(look, 1000);
}
