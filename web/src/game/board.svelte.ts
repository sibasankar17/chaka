// The winners' page: villages while people play, then the Sun wheel, then the race. Every phone sees it together.
import { letterOf, type Answer } from "../../../engine/rules";
import type { MineReply, Winner } from "../../../engine/protocol";
import { N, STEP } from "../facts";
import { demo } from "../services/backend";
import { ONLINE, buzz, calm } from "../services/env";
import { sounds } from "../services/sound";
import { bandStop } from "../services/audio";
import { at, petals } from "./state.svelte";
import { askMine, event, myWheels, sent } from "./event.svelte";
import { show } from "./flow.svelte";

let answer = $state.raw<MineReply | null>(null);
/** The server's word after the reveal, with the right answers. In memory only, never saved. */
export const results = { get now() { return answer; }, set now(v) { answer = v; } };

export const board = $state({
  part: "live" as "live" | "sun" | "race",
  shown: 0,                                    // how many spins this phone has seen
  drawn: 0, rot: 0, telling: true,             // the Sun wheel: spins marked on it, its rotation, whether it has stopped
  lanes: [] as Lane[], over: false, mine: false,
  raced: false, again: false,                  // again: back to the winners from the own wheel, without a second race
  pick: -1, own: () => {},
});
export interface Lane { p: Winner; v: number; stopped: boolean }
let raceNo = 0, sunNo = 0, ownT = 0;
export const spins = () => event.view?.spins ?? [];

/** Leaving the page stops whatever is moving on it. */
export function leaveBoard() { raceNo++; sunNo++; bandStop(); }
/** What belongs on the page now. `back`: the villages, whatever the state. */
export function live(back = false): void {
  raceNo++; const v = event.view;
  if (!back && v?.state === "revealed" && v.top?.length) return reveal();
  if (ON_SUNWHEEL && !back && v?.state === "closed") return sunView();
  sunNo++; board.part = "live";
}

/* ---------- the Sun wheel ---------- */
export const marked = (k: number): Answer[] => { const a: Answer[] = Array(N).fill(null); for (const s of spins().slice(0, k)) a[s.q] = letterOf(s.a); return a; };
/** What this phone has to do with the latest spin. */
export const hitBy = (k: number) => { const s = spins()[k - 1], own = sent.now.filter(m => m.answers); return { own, won: s ? own.filter(m => m.answers[s.q] === s.a) : [] }; };
export function sunView(): void {
  if (!ON_SUNWHEEL) return live(); sunNo++; raceNo++; board.part = "sun"; const k = spins().length; if (k > board.shown) return sunTurn();
  board.shown = board.drawn = k; board.telling = true; if (k) board.rot = -spins()[k - 1].q * STEP;
}
let idle = () => 0; /** The resting wheel turns slowly: how far it has come. */ export const whenIdle = (f: () => number) => { idle = f; };
function sunTurn() {
  const id = ++sunNo, k = spins().length, q = spins()[k - 1].q; board.rot += idle(); board.drawn = Math.max(0, k - 1); board.telling = false;
  const from = board.rot, to = -q * STEP - 360 * Math.ceil((q * STEP + from) / -360 + 2), D = calm ? 1 : 7000, t0 = performance.now(); let tick = 0; sounds.small(0, .12);
  const step = (now: number) => {
    if (id !== sunNo) return; const t = Math.min(1, Math.max(0, (now - t0) / D)), r = from + (to - from) * (1 - Math.pow(1 - t, 3)), b = Math.floor(r / STEP);
    board.rot = r; if (b !== tick && t < 1) { tick = b; sounds.knock(0, .35); if (b % 8 === 0) sounds.small(0, .05); }
    if (t < 1) { requestAnimationFrame(step); return; }
    board.rot = -q * STEP; board.shown = board.drawn = k; board.telling = true; const won = hitBy(k).won.length;
    if (won) buzz([120, 60, 240]); sounds.bell(0); if (won || !ONLINE) { sounds.call(.35); petals(); }
  };
  step(t0);
}

/* ---------- the race ---------- */
export function reveal() {
  const top = event.view?.top; if (!top?.length) return; const quick = calm || board.again, id = ++raceNo, max = top[0].score || 1; sunNo++;
  board.part = "race"; board.over = board.mine = false; board.lanes = [...top].sort(() => Math.random() - .5).map(p => ({ p, v: 0, stopped: false })); scrollTo(0, 0);
  const D = quick ? 1 : 9500, t0 = performance.now() + (quick ? 0 : 1500); if (!quick) sounds.race(11);
  const step = (now: number) => {
    if (id !== raceNo) return; const t = Math.min(1, Math.max(0, (now - t0) / D)), s = max * (1 - Math.pow(1 - t, 1.7));
    for (const l of board.lanes) {
      l.v = Math.min(l.p.score, s);
      if (s >= l.p.score - .001 && !l.stopped) { l.stopped = true; if (l.p.score < max) sounds.note([0, 2, 3][Math.floor(Math.random() * 3)], 0, .45); }
    }
    if (t < 1) requestAnimationFrame(step); else setTimeout(() => { if (id === raceNo) crown(top, id); }, quick ? 0 : 500);
  };
  step(performance.now());
}
function crown(top: readonly Winner[], id: number) {
  board.lanes = top.map(p => ({ p, v: p.score, stopped: false })); board.over = true; board.raced = true; bandStop(); if (!board.again) { sounds.blessing(); petals(); }
  void askMine().then(() => { if (id === raceNo && at("board") && myWheels().length) board.mine = true; });
}
/** Demo mode: the organiser's buttons. */
export const demoSpin = () => { demo?.spin(); if (at("board") && board.part !== "sun") sunView(); };
export const demoReveal = () => demo?.reveal();
export const demoBack = () => { if (demo) demo.again(); live(true); };

/* ---------- the own wheel, open again at any time ---------- */
board.own = () => {
  const l = myWheels(); if (!l.length) return show("lobby"); if (!l[board.pick]) board.pick = l.length - 1; clearTimeout(ownT);
  if (ONLINE && event.view?.state === "revealed") void askMine().then(() => { if (at("own") && !results.now) ownT = window.setTimeout(board.own, 8000); });
};
