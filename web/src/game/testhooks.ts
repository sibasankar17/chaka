// Only for tests (vite --mode hooks): the names that version 1 had as globals, so that its own test suites can drive this page and look into it.
// A normal build leaves this file out. Nothing here has a behaviour of its own: each name leads to what the game itself uses.
import { flushSync } from "svelte";
import { N, STEP, W, num } from "../facts";
import { backend } from "../services/backend";
import { CLIPS, PICTURES, artUrl, library } from "../services/library.svelte";
import type { Link } from "../services/link.svelte";
import { screen as phone } from "../services/screen.svelte";
import { settings } from "../services/settings.svelte";
import { sounds } from "../services/sound";
import { store, type Kept } from "../services/store";
import { narrator } from "../services/voice.svelte";
import { results } from "./board.svelte";
import { event, flush, outbox, person, play as begin, refused, sent, setPerson } from "./event.svelte";
import { PLACE, show } from "./flow.svelte";
import { after, stirred } from "./help.svelte";
import { mine } from "./others.svelte";
import * as P from "./play.svelte";
import { say, unsay } from "./say.svelte";
import { hop, round, type Screen } from "./state.svelte";
import * as S from "./story.svelte";

const byId = (id: string) => document.getElementById(id) as HTMLElement;
/** Version 1 changed the page at once, so a test may look at it in the same breath. */
const now = <A extends unknown[], R>(f: (...a: A) => R) => (...a: A): R => { const r = f(...a); flushSync(); return r; };
/** A list of yes and no, as the set of questions that it was. */
const setOf = (list: () => boolean[]) => ({
  has: (q: number) => list()[q], add: (q: number) => { list()[q] = true; }, delete: (q: number) => { list()[q] = false; },
  clear: () => { list().fill(false); }, get size() { return list().filter(Boolean).length; },
});
/** What is on the phone, and what the page holds of it at this moment. */
function keep<K extends keyof Kept>(k: K, v: Kept[K]) {
  const live: Partial<Record<keyof Kept, { now: unknown }>> = { me: person, mine: sent, outbox, refused };
  if (k === "voice" || k === "auto" || k === "awake" || k === "full") Object.assign(settings, { [k]: v }); else if (live[k]) live[k].now = v; else store.set(k, v);
}

export function startHooks() {
  // names that never change
  const fixed = {
    $: byId, N, STEP, od: num, ART: PICTURES, CLIPS, artUrl, bag: library.clips, pics: library.pictures, player: narrator.player, sounds,
    LUCK: W.lines.luck, STAGE: W.lines.stage, TEASE: W.lines.tease, NUDGE: ON_HELP ? W.help.nudge : [], SAME: ON_OTHERS ? W.others.same : [], SAME0: ON_OTHERS ? W.others.nobody : [],
    store: { get: store.get, set: now(keep) }, ws: { close: () => (backend as Link).drop() },
    carved: setOf(() => round.carved), heard: setOf(() => round.heard), helped: setOf(() => round.helped),
    open: (id: string) => !byId(id).hidden, isFull: () => phone.full, have: (v: "f" | "m") => library.have(v), held: S.held,
    show: now((s: string) => show((s === PLACE ? "place" : s) as Screen)), begin: now(begin), lobby: now(() => {}), setMe: now(setPerson),
    go: now(P.go), question: now(P.question), choose: now(P.choose), luck: now(P.luck), step: now(P.step), finish: now(P.finish), newWheel: now(P.anew),
    say: now(say), unsay: now(unsay), hush: now(S.hush), speak: S.speak, openStory: now(S.openStory), closeStory: now(S.closeStory), flush,
  };
  for (const [k, value] of Object.entries(fixed)) Object.defineProperty(window, k, { value, configurable: true, writable: true });

  // names that stood for a changing value
  const live = {
    get view() { return event.view; }, get results() { return results.now; }, get run() { return mine.run; }, get firsts() { return mine.firsts; },
    get answers() { return round.answers; }, set answers(v) { round.answers = v; }, get cur() { return round.cur; }, set cur(v) { round.cur = v; },
    get last() { return round.last; }, set last(v) { round.last = v; }, get guess() { return round.guess; }, get spent() { return round.spent; }, get weigh() { return round.weigh; },
    get inviteAt() { return round.inviteAt; }, set inviteAt(v) { round.inviteAt = v; }, get skips() { return round.skips; }, set skips(v) { round.skips = v; }, get taps() { return round.taps; }, set taps(v) { round.taps = v; },
    get lock() { return P.play.lock; }, set lock(v) { P.play.lock = v; }, get hopping() { return hop.on; },
    get storyOf() { return S.story.of; }, get talk() { return narrator.talk; }, get awake() { return phone.lamp; },
    get HELP() { return after.guess; }, set HELP(v) { after.guess = v; }, get IDLE() { return after.idle; }, set IDLE(v) { after.idle = v; },
    // the clocks of the reminders and of the hurry words can only be set back
    set nudged(_: number) { stirred(); }, set still(_: number) { stirred(); }, set teasedAt(_: number) { S.resetTease(); },
    /** How far the board has turned, if it is one that turns. */
    get rot() { return parseFloat(byId("spin").style.transform.slice(7)); },
  };
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(live))) Object.defineProperty(window, k, { ...d, configurable: true });
}
