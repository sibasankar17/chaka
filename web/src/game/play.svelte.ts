// Playing: a question comes, an answer is taken, the next question follows. How the questions are laid out, and how one of them
// is brought, is the business of the board (own.ts).
import * as R from "../../../engine/round";
import { LETTERS, type Letter } from "../../../engine/rules";
import { N, SHAPE, W, fill, letter, openKey } from "../facts";
import type { BoardMoves } from "../own";
import { calm, pause } from "../services/env";
import { sounds } from "../services/sound";
import { narrator } from "../services/voice.svelte";
import { store } from "../services/store";
import { asking, at, hop, petals, round, ui } from "./state.svelte";
import { line, say, unsay } from "./say.svelte";
import * as S from "./story.svelte";
import { firstsHere, others } from "./others.svelte";

export const play = $state({
  lock: false,             // an answer is being taken, or the board brings a question
  turning: -1,             // the question just answered: until the page turns, another tap changes the answer
  carving: -1,             // the answers of this question are being carved in
  call: false,             // the board invites: it can bring any open question
});
S.whenBusy(() => play.lock);

let stays = 0;             // counts every change of question, so that a wait belongs to one stay only
let turnNo = 0, luckNo = Math.floor(Math.random() * 3), skipNo = Math.floor(Math.random() * 2), callT = 0, carveT: number[] = [];
export const done = () => R.built(round);
const flip = () => Math.floor(Math.random() * 2);
const note = (q: number, t = 0, vol?: number) => sounds.note(sounds.tune[q % sounds.tune.length], t, vol);

/* ---------- which question ---------- */
export function go(q: number) {
  stays++; if (play.call) { uninvite(); if (W.lines.tease.spin.includes(line.text)) unsay(); }      // an invitation is never left standing over the next question
  round.cur = (q + N) % N; store.set("at", round.cur);
  question(); S.autoStory();
}
/** A question has come: by itself, by a tap, or because a finger has moved the board to it. */
export function question() { S.forgetSecond(); S.turned(); if (play.carving !== round.cur) carve(); }
export function finish(on: boolean) { ui.ready = on; }

/* ---------- no rushing: the answers are carved in one by one, and only then can be tapped ---------- */
export const CARVE = { first: 650, gap: 480, rest: 350 };
export function carve() {
  const q = round.cur; carveT.forEach(clearTimeout); carveT = []; play.carving = -1;
  if (round.answers[q] != null) round.carved[q] = true; if (round.carved[q] || !asking()) return;      // not before somebody sees it
  play.carving = q; const n = SHAPE.choices[q];
  for (let i = 0; i < n; i++) carveT.push(window.setTimeout(() => { if (asking()) sounds.chisel(); }, CARVE.first + i * CARVE.gap));
  carveT.push(window.setTimeout(() => { play.carving = -1; if (!asking()) return; round.carved[q] = true; round.readyAt[q] = Date.now(); }, CARVE.first + (n - 1) * CARVE.gap + CARVE.rest));
}

/* ---------- the board brings a question ---------- */
/** The board on show, if it takes its time to bring a question. */
export const moves: BoardMoves = {};
export function uninvite() { clearTimeout(callT); play.call = false; }
function callFor(ms: number) { uninvite(); play.call = true; callT = window.setTimeout(uninvite, ms); }
/** Now and then between two questions, and when somebody is stuck: a word that the board can choose. */
export function invite(k: number) {
  if (!asking() || play.lock || hop.on || R.openOthers(round) < 2) return false;
  R.planInvite(round); callFor(8000); say(W.lines.tease.spin[k], 5600); void S.speak("spin" + (k + 1)); return true;
}
/** Any question that is still open. */
export function luck() {
  if (play.lock || hop.on || !asking() || S.listening()) return;
  uninvite(); round.inviteAt = Math.max(round.inviteAt, done() + 4); const q = R.luckyQuestion(round);
  if (q < 0) { say(W.say.last, 3000); sounds.knock(0, .3); return; }
  const k = luckNo++ % W.lines.luck.length; play.lock = true; S.closeStory(); say(W.lines.luck[k], calm ? 1200 : 5000); const said = S.speak("r" + (k + 1));
  void Promise.resolve(moves.bring?.(q)).then(() => Promise.race([said, pause(1500)])).then(() => {
    play.lock = false; if (!asking()) return; sounds.bell(0, .12); go(q); say(fill(W.say.arrived, q + 1), 2200);
  });
}

/* ---------- answers ---------- */
const save = () => { store.set("draft", [...round.answers]); store.set("helped", round.helped.flatMap((h, q) => h ? [q] : [])); };
/** An answer on the question on show moves on to the next one. An answer picked on the board for another question brings that question up with
 *  the choice made, but only if it has been read: nobody answers something they have not seen. */
export function choose(q: number, a: Letter) {
  if (play.lock) return; const here = q === round.cur && !ui.ready;
  if (!here && S.listening()) return;
  if (!round.carved[q]) { if (here) sounds.knock(0, .2); else { finish(false); go(q); } return; }
  if (openKey && round.answers[q] != null) { finish(false); if (!here) go(q); sounds.knock(0, .2); say(W.say.final); return; }   // the right answer has been shown
  const o = R.answer(round, q, a, { here, cut: here && S.inStory(), now: Date.now() }), said = o.fresh && o.stage >= 0;
  save(); sounds.knock(0, .3); note(q); finish(false); go(q);
  const good = !!openKey && openKey[q] === a; if (said || good) sounds.bell(.1, .14);
  if (openKey) say(good ? W.review.yourRight : `${W.review.right}: ${letter(openKey[q]!)}`, good ? 1500 : 2800); else if (said) say(W.lines.stage[o.stage]);
  if (o.thrice && !openKey) say(W.say.thrice, 3400);
  const them = ON_OTHERS && o.plain && !o.mood ? others(q, a) : null; if (ON_TOGETHER) firstsHere(q, a);
  if (them) say(them.text, 4200);
  if (!here && !(o.fresh && o.done === N)) return;       // picked on the board: it stays there to be seen, unless it was the last one
  const big = said && o.stage > 0;                       // half, and three quarters: all answers for a moment
  if (o.twice) { if (big) void half(o.stage).then(() => { if (round.cur === q && at("build")) S.weighIt(q); }); else S.weighIt(q, said ? 2600 : 0); return; }
  play.lock = true; play.turning = q; const my = ++turnNo; S.closeStory();
  // a word for the builder, never about right or wrong; the next question comes when it has been said
  const word = o.mood ? S.tease(o.mood) : (o.fresh || o.weighing) && o.done < N ? pause(180).then(() =>
    said && o.stage === 1 ? S.speak("half2").then(ok => ok || S.speak("s" + o.done)) : S.speak(said ? "s" + o.done : them ? them.clip : "a" + (o.done % 8 + 1))) : null;
  const least = openKey ? (good ? 1500 : 2800) : them || o.mood ? 1900 : o.thrice ? 2400 : calm ? 150 : 480;
  const seen = pause(least), whole = big && (openKey ? seen.then(() => my === turnNo && asking() ? half(o.stage) : undefined) : half(o.stage));      // the right answer is looked at first
  void Promise.all([seen, whole, word && Promise.race([word, pause(o.mood ? 5600 : them ? 4200 : big && o.stage === 1 ? 6500 : 3200)])]).then(() => {
    if (my !== turnNo) return; play.lock = false; play.turning = -1; if (them && line.text === them.text) unsay();
    if (round.cur !== q || !asking()) return; const next = R.nextOpen(round);
    if (next < 0) {
      finish(true); sounds.done(); setTimeout(() => { if (ui.ready && at("build") && !ui.roll && !ui.form) void S.speak("done"); }, 900); return;
    }
    if (o.fresh && R.mayInvite(round, o.done) && invite(flip())) {
      const stay = stays; setTimeout(() => { if (my === turnNo && stay === stays && round.cur === q && !play.lock && !hop.on && S.story.of < 0 && asking()) { uninvite(); go(next); } }, 5200); return;
    }
    go(next); if (openKey && said && !big) say(W.lines.stage[o.stage]);
    if (o.fresh && o.done === N - 1) { say(W.say.last, 3400); if (!narrator.talk && S.story.of < 0) void S.speak("last"); }
  });
}
/** A tap on one of the four answers. Until the page turns, another tap simply changes the answer: a slip of the thumb. */
export function tapAnswer(a: Letter) {
  const q = round.cur; if (!play.lock) return choose(q, a);
  if (openKey || play.turning !== q || !R.correct(round, q, a)) return;
  save(); sounds.knock(0, .3); go(q); S.closeStory(true);
}
/** Half of the questions, and the last quarter: it fills the screen for a moment; a tap goes on. */
let endHalf = () => {};
function half(stage: number): Promise<void> {
  ui.half = { line: W.lines.stage[stage], more: stage === 1 ? W.play.rest : W.play.soon }; unsay(); sounds.call(.1); petals(); const since = Date.now();
  return new Promise(res => {
    const end = () => { clearTimeout(t); ui.half = null; endHalf = () => {}; res(); }, t = window.setTimeout(end, stage === 1 ? 6500 : 4200);
    endHalf = () => { if (Date.now() - since < 500) return; S.hush(); end(); };
  });
}
export const tapHalf = () => endHalf();

/* ---------- back and next ---------- */
export function step(d: 1 | -1) {
  if (play.lock && play.turning < 0) return; const q = round.cur, cut = S.inStory(), left = round.answers[q] == null;
  if (cut && !round.asked[q]) return S.askToStay();
  R.tapped(round, Date.now()); if (play.lock) { play.lock = false; play.turning = -1; } turnNo++;
  if (ON_TWICE && d > 0 && round.weigh === q) { const n = R.nextOpen(round); if (n < 0) finish(true); else go(n); if (cut) void S.tease("cut"); return; }
  if (d > 0 && q === N - 1 && done() === N) { S.closeStory(); finish(true); sounds.done(); return; }      // everything looked through once more
  go(q + d);
  if (cut) void S.tease("cut"); else if (left && d > 0) skipped(); else if (round.taps.length > 4) { round.taps = []; void S.tease("fast", 9000); }
}
/** Every question left without an answer is noticed; the third in a row points to the board. */
function skipped() {
  const i = R.skipped(round, skipNo); if (i === "fast") return void S.tease("fast"); if (round.skips === 1) skipNo++;
  void S.tease("skip", 0, i); if (i === 3 && R.openOthers(round) > 1) callFor(6000);
}

/* ---------- the board is tapped, or moved by a finger ---------- */
export function pick(q: number, a?: Letter) { if (play.lock) return; if (a !== undefined) return choose(q, a); if (S.listening()) return; finish(false); go(q); sounds.knock(); }
/** Under a finger the questions pass by; the one it stops at stays. */
export function passing(q: number) { if (!ui.ready) { round.cur = q; question(); } }
export function stopped(q: number) { if (!ui.ready) go(q); }

/* ---------- from the beginning ---------- */
/** All is empty again. Nothing is asked yet: that begins with `begin`. */
export function anew() {
  S.forgetFaded(); Object.assign(round, R.newRound(SHAPE), { cur: 0 }); store.set("at", 0); stays++; turnNo++; play.lock = false; play.turning = -1; hop.on = false; hop.a = -1; store.set("draft", null); store.set("helped", []); store.set("heard", []);
  carveT.forEach(clearTimeout); play.carving = -1; uninvite(); S.forgetSecond(); S.closeStory(); finish(false);
}
export function begin() {
  const n = R.resumeAt(round, store.get("at", 0)); if (n < 0) return finish(true); finish(false); go(n);
  if (R.isEmpty(round)) setTimeout(() => { if (at("build") && S.story.of < 0 && R.isEmpty(round)) say(W.say.first, 8000); }, 400);
}
/** What the phone still knows of a game begun earlier. */
export function recall() {
  for (const q of store.get("heard", [])) if (q >= 0 && q < N) round.heard[q] = true;
  for (const q of store.get("helped", [])) if (q >= 0 && q < N) round.helped[q] = true;
  const d = store.get("draft", null); if (Array.isArray(d) && d.length === N) round.answers = d.map((a, q) => a === 0 || a === 1 || a === 2 || a === 3 ? a < SHAPE.choices[q] ? a : null : null);
  go(Math.max(0, R.resumeAt(round, store.get("at", 0))));
}
export const answersNow = () => round.answers.map(a => a == null ? "-" : LETTERS[a]).join("");
/** After everything was seen whole: change something. */
export function change() { finish(false); go(0); }

