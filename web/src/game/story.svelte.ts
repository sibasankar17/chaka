// The story behind each question: told by voice, or to be read. While it is told the board stands still.
import { held as heldBack } from "../../../engine/round";
import { W, num, quiz } from "../facts";
import { buzz } from "../services/env";
import { settings } from "../services/settings.svelte";
import { sounds } from "../services/sound";
import { store } from "../services/store";
import { narrator } from "../services/voice.svelte";
import { asking, at, round, ui } from "./state.svelte";
import { line, say, unsay } from "./say.svelte";

export const story = $state({
  of: -1,                 // the question whose story is on the leaf
  call: false,            // the leaf glows: here is a hint
  bye: false,             // the words are fading
});
/** The clip of a story is being played. */
export const telling = () => !!narrator.talk?.story;
export const hasStory = (q: number) => ON_STORIES && !!quiz.questions[q].story;
export const held = (q: number) => ON_TWICE && heldBack(round, q);

let autoT = 0, soonT = 0, decideT = 0, holding: object | null = null, toldOf = -1, faded = -1, leftAt = 0, openedAt = 0, teasedAt = -1e9;
const turn: Partial<Record<keyof typeof W.lines.tease, number>> = {};

export const hush = () => narrator.hush();
export const speak = (name: string) => narrator.speak(name);
narrator.stopped = t => { clearTimeout(autoT); if (ON_TWICE && t?.story && round.weigh === round.cur) decide(); };

/** Every story opened leaves a small light on its question. */
function hearing(q: number) {
  if (round.heard[q]) return; round.heard[q] = true; story.call = false; sounds.small(0, .05);
  store.set("heard", round.heard.flatMap((h, i) => h ? [i] : []));
}
export function tell(from = 0) {
  hush(); clearTimeout(soonT); holding = null; if (!settings.voice || story.of < 0) return;
  narrator.tell(story.of, from);
}
/** The story of a new question waits for the answers to be carved, and for the word that is still being said. */
function tellSoon(q: number, ms: number) {
  clearTimeout(soonT);
  const go = () => { if (round.cur !== q || story.of !== q || !at("build")) return; if (narrator.talk) soonT = window.setTimeout(go, 250); else tell(); };
  soonT = window.setTimeout(go, ms);
}
export function openStory(wait: number) {
  if (!hasStory(round.cur)) return;
  story.of = round.cur; openedAt = Date.now(); hearing(round.cur); if (!wait || telling()) hush();
  if (!settings.muted) wait ? tellSoon(round.cur, wait) : tell();
}
/** `soft`: a word that is being said may go on. */
export function closeStory(soft = false) { story.of = -1; holding = null; if (!soft || telling()) hush(); }
/** A new question is on show. */
export function turned() { if (faded !== round.cur) faded = -1; if (story.of !== round.cur) closeStory(true); story.call = false; }
export const forgetFaded = () => { faded = -1; };

/** The words are open without a voice: the time it takes to read them. */
export const reading = () => story.of >= 0 && !narrator.talk && toldOf !== story.of && Date.now() - openedAt < quiz.questions[story.of].story!.length * 80;

/** Switched on in the settings: every new question brings its story. */
export function autoStory() {
  const q = round.cur; if (!hasStory(q) || held(q) || !settings.auto || round.answers[q] != null || story.of === q || faded === q || !asking()) return;
  const last = round.answers.filter(a => a == null).length === 1 && !settings.muted && !!settings.voice;
  openStory(last ? 0 : round.carved[q] ? 500 : 2500);
  if (last) speak("last").then(() => { if (story.of === q && at("build")) autoT = window.setTimeout(tell, 500); });
}
/** The leaf is tapped: tell; tapped again: stop; again: from the start. */
export function tapLeaf() {
  const q = round.cur; holding = null; if (!hasStory(q)) return;
  if (story.of === q) { if (telling()) hush(); else if (settings.voice && !settings.muted) tell(); else { faded = q; closeStory(); } return; }      // only read: put away
  if (held(q)) { sounds.nudge(); say(W.twice.explain, 2800); return; }
  // the second story opened tells that they can come by themselves
  if (settings.auto === null && round.heard.filter(Boolean).length === 1 && !round.heard[q] && settings.voice) say(W.say.auto, 5000);
  openStory(0);
}

/* ---------- told and left alone for two seconds: the words fade and the picture comes back.
   Words that were never spoken stay, they are being read ---------- */
function touched() { leftAt = Date.now(); story.bye = false; }
function look() {
  if (story.of < 0) { toldOf = -1; return; }
  if (narrator.talk) { leftAt = Date.now(); if (telling() && narrator.at > .4 && !narrator.player.paused) toldOf = story.of; return; }
  if (toldOf !== story.of || Date.now() - leftAt < 2000 || story.bye || !at("build") || ui.prefs) return;
  story.bye = true;
  setTimeout(() => { if (!story.bye) return; story.bye = false; if (story.of === toldOf && !narrator.talk) { faded = story.of; closeStory(); } }, 480);
}
export function startStories() {
  if (ON_VOICES) document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); });
  if (!ON_STORIES) return;
  for (const e of ["pointerdown", "pointermove", "touchmove", "keydown"]) addEventListener(e, touched, { capture: true, passive: true });
  setInterval(look, 200);
}

/* ---------- somebody in a hurry gets a friendly word instead of a sudden silence. Never about right or wrong ---------- */
/** In the middle of the story of the question on show; its last second and a half do not count. */
export const inStory = () => telling() && story.of === round.cur && !(narrator.left < 1.5);
export function tease(kind: keyof typeof W.lines.tease, gap = 0, i?: number): Promise<boolean> | null {
  const now = Date.now(); if (now - teasedAt < gap) return null; teasedAt = now; const all = W.lines.tease[kind];
  if (i === undefined) i = turn[kind] = ((turn[kind] ?? Math.floor(Math.random() * all.length)) + 1) % all.length;
  say(all[i], 4400); return speak(kind + (i + 1));
}
export const resetTease = () => { teasedAt = -1e9; };
/** Leaving in the middle of a story: the first time it asks, and the story goes on; the second time it lets go. */
export function askToStay() {
  const q = round.cur, from = narrator.at, me = holding = {}; round.asked[q] = true; sounds.knock(0, .3); hush(); holding = me;
  tease("wait")?.then(() => { if (holding === me && !narrator.talk && round.cur === q && story.of === q && at("build")) tell(Math.max(0, from - .8)); });
}
let lockSaid = 0;
/** While a story is told the board cannot be moved or tapped to another question; the header says why. */
export function listening() {
  if (!telling() || !asking()) return false;
  sounds.knock(0, .3); if (Date.now() - lockSaid > 2500) { lockSaid = Date.now(); say(W.say.listening, 3000); } return true;
}

/* ---------- second chance: first the answer, then the story, then keep it or change it ---------- */
export const second = $state({ ask: false });      // "next" has become "keep"
/** `praise`: so long the header still belongs to a word of praise. */
export function weighIt(q: number, praise = 0) {
  round.kept[q] = true; round.weigh = q; closeStory(); if (!praise) say(W.twice.lines[0], 7000);
  setTimeout(() => {
    if (round.weigh !== q || story.of >= 0) return; if (praise) say(W.twice.lines[0], 7000);
    speak("keep").then(() => { if (round.weigh === q && round.cur === q && story.of < 0 && at("build")) { openStory(0); if (!narrator.talk) decide(5000); } });      // without a voice there is time to read what to do
  }, praise || 250);
}
/** The story is over: ask, and wait as long as it takes. Nothing moves on by itself here. */
function decide(ms = 350) {
  clearTimeout(decideT); const q = round.cur;
  decideT = window.setTimeout(() => {
    if (round.weigh !== q || round.cur !== q || narrator.talk || busy() || holding || !asking()) return;
    const first = !second.ask; second.ask = true; if (line.text !== W.twice.lines[1]) say(W.twice.lines[1], 36e5); if (first && !document.hidden) speak("keep2");
  }, ms);
}
export function forgetSecond() { if (round.weigh !== round.cur) round.weigh = -1; if (ON_TWICE && W.twice.lines.includes(line.text)) unsay(); second.ask = false; }
/** Set by the game: an answer is being taken, or the board is moving. */
let busy = () => false; export const whenBusy = (f: () => boolean) => { busy = f; };

/** How much of the voices is on the phone. */
export const stockLine = (share: number) => share >= 1 ? W.prefs.stocked : W.prefs.stocking.replace("#", num(Math.floor(share * 100)));
/** A message for everybody. */
export function announce(text: string) { say(text, 12000); sounds.small(0, .12); buzz([90, 60, 90]); }
