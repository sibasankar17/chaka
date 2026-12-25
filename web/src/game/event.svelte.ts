// The event as this phone knows it: what the server says, who plays here, and what was sent from here.
import type { JoinBody, JoinReply, Joined, MineReply, View } from "../../../engine/protocol";
import { pack, unpack, type Answer } from "../../../engine/rules";
import { clockIn, clean, groupList, searchBy, tagFor } from "../../../engine/text";
import { N, W, fill, quiz } from "../facts";
import { backend, demo } from "../services/backend";
import { ONLINE, uid } from "../services/env";
import { sounds } from "../services/sound";
import { store, type Kept, type MyEntry } from "../services/store";
import { asking, at, petals, round, ui } from "./state.svelte";
import { say } from "./say.svelte";
import { announce, hush } from "./story.svelte";
import * as P from "./play.svelte";
import { mine as firstAnswers, newRun } from "./others.svelte";
import { board, corrected, live, results, reveal, sunView } from "./board.svelte";
import { enter, openGate, show } from "./flow.svelte";

/* ---------- what is kept on the phone. In demo mode what was sent is only in memory ---------- */
function kept<K extends keyof Kept>(k: K, first: Kept[K], real = true) {
  let v = $state.raw(ON_TOGETHER && real ? store.get(k, first) : first);
  if (ON_TOGETHER && real) addEventListener("storage", e => { if (e.key === quiz.storage + k) v = store.get(k, first); });      // another window of the same phone
  return { get now() { return v; }, set now(x: Kept[K]) { v = x; if (real) store.set(k, x); }, again() { v = store.get(k, first); } };
}
export const person = kept("me", { name: "", village: "" }), sent = kept("mine", [], ONLINE), outbox = kept("outbox", [], ONLINE), refused = kept("refused", [], ONLINE);
/** One's own that still have to arrive on the screen with everybody's. */
export const queue: Joined[] = [];
/** The screen with everybody's: somebody has finished; the number has changed. */
export const place = { arrive: (_: Joined) => {}, settle: () => {} };

/* ---------- the server's word ---------- */
const HALF_DAY = 432e5, seen = () => store.get("seen", null);
/** What was last heard, if that is not too long ago: it stands in until the server speaks. */
const last = () => { const s = seen(); return s && Date.now() - s.at <= HALF_DAY ? s : null; };
let view = $state.raw<View | null>(null), skew = (ON_TOGETHER && last()?.skew) || 0;
export const event = { get view() { return view; } };
const boot = Date.now();
export const now = () => Date.now() + skew;
/** The clock as shown: changes once a second. */
export const time = $state({ now: Date.now(), left: 0 });

/** Normally the server says when it starts. Without a signal the phone goes by what it last heard, and by the countdown it already has. */
export function canPlay(): boolean {
  if (!ONLINE) return true; void time.now;
  const v = view ?? last(); if (!v) return Date.now() - boot > 15000;
  return v.state === "open" || v.state === "waiting" && !!v.start && !backend.linked && now() > v.start + 1500;
}
/** Closed, but nothing has been revealed yet: what is finished can still be sent. */
export const canRoll = () => canPlay() || !!view && view.state === "closed" && !view.spins.length && P.done() === N;
/** The moment of the start, or 0. */
export const counting = () => { const v = ONLINE ? view ?? last() : null; return v?.state === "waiting" && v.start || 0; };

/** A new round: the answers of the old one are forgotten, sent or in the making. What was not sent yet is refused by the server, and that is said. */
function forget() {
  sent.now = []; refused.now = refused.now.filter(r => !r.entry); if (pending) { pending = null; ui.form = false; }
  newRun(); if (round.answers.some(a => a != null)) { P.anew(); if (at("build")) P.begin(); }
}

function apply(v: View, joined?: Joined) {
  const was = view, before = was?.round ?? seen()?.round, n = v.spins.length, turned = was?.state !== v.state; view = v; skew = v.now - Date.now();
  if (v.state !== "revealed") { results.now = null; board.raced = false; }
  if (ONLINE) {
    store.set("seen", { state: v.state, start: v.start, skew, at: Date.now(), round: v.round });
    if (before && v.round ? before !== v.round : v.state === "waiting" && !v.count && (sent.now.length || P.done())) forget();      // a server of version 1 has no name for the round
    if (!was) tellFirsts();
  }
  // it begins: everybody in the lobby starts together
  if (was?.state === "waiting" && v.state === "open") {
    const closed = ui.gate; tick(); if (closed && was.start) enter(); else if (!closed) sounds.call(0);
    if (person.now.name) setTimeout(() => { if (!ui.gate && at("lobby") && canPlay()) play(); }, closed ? 2700 : 1100);
  }
  const fixed = !!was && !turned && v.state === "revealed" && (was.count !== v.count || JSON.stringify(was.top) !== JSON.stringify(v.top));      // by the organiser
  hold(); if (at("own") && (turned || fixed || !myEntries().length)) board.own();
  if (!was || n < board.shown) board.shown = n;
  const own = joined && sent.now.some(m => m.id === joined.id); if (at("place") && joined && !own) place.arrive(joined); else place.settle();
  const news = !!was && (n > board.shown || turned && v.state === "revealed");
  if (news && ui.gate) openGate(false);
  if (news && !at("board") && !ui.form) { ui.roll = null; show("board"); return; }                                  // every phone sees the spin together
  if (was && turned && v.state === "waiting" && (at("board") || at("own") || at("place")) && !ui.form) { ui.roll = null; show("lobby"); return; }
  if (at("board")) {                                                                                                // the demo's own buttons stand on that page
    const old = was?.spins.length ?? 0; if (!ONLINE && turned && v.state === "revealed") reveal(); else if (ONLINE && turned || n < old) live(); else if (n > old) sunView(); else if (fixed) corrected();
  }
  else if (n > board.shown) setTimeout(() => { if (!at("board")) board.shown = Math.max(board.shown, Math.min(n, view?.spins.length ?? 0)); }, 7000);
}
/** Nobody sees a question before the start, or after the close. */
export function hold() { if (at("build") && !canRoll() && !ui.form && !ui.roll) show("lobby"); }
export function play() { show("build"); if (at("build")) P.begin(); }

/* ---------- the player ---------- */
export function setPerson(name: string, village: string) { person.now = { name, village }; here(); }
const here = () => backend.tell("lamp", person.now.name ? person.now : null);
export function tellFirsts() { const { run, firsts } = firstAnswers, r = view?.round; if (run && r && /[A-D]/.test(firsts)) backend.tell("firsts", { round: r, run, firsts }); }

export const fitting = ON_TOGETHER ? searchBy(quiz.event.sounds).fitting : null!;
export const groups = () => groupList(view?.places ?? [], view?.lobby?.villages ?? [], (view?.villages ?? []).map(g => g.v));
let lastTag = "";
/** A game tag for everybody who does not want to type a name; none that somebody here already has. */
export const newTag = () => lastTag = tagFor(quiz.event.tags, new Set([...view?.lobby?.names ?? [], ...(view?.recent ?? []).map(w => w.name), lastTag]));
/** Whether there are any. */
export const TAGGED = ON_TOGETHER && quiz.event.tags.length > 0;
export const isTag = (s: string) => !!s && s === lastTag;

/* ---------- one's own ---------- */
export interface Own { id: string; name: string; answers: string; place: number }
/** Kept here until there is a signal. What is on its way at this moment does not count yet. */
const unsent = () => outbox.now.filter(e => e.req !== form.sending);
export const myEntries = (): Own[] => [...sent.now, ...unsent().map(e => ({ id: e.req, name: e.name, answers: e.answers, place: 0 }))].filter(m => m.answers);
export const resultOf = (id: string) => results.now?.mine.find(m => m.id === id && (m.rank || m.guest && m.answers)) ?? null;
export async function askMine() {
  const l = sent.now; if (!ONLINE || !l.length || view?.state !== "revealed") return;
  const r = await backend.ask<MineReply>("mine", { list: l.map(({ id, token }) => ({ id, token })) }); if (!r.ok || (view as View | null)?.state !== "revealed") return;
  results.now = r.ok; const by = new Map(r.ok.mine.map(m => [m.id, m]));
  sent.now = sent.now.flatMap(m => { const x = by.get(m.id); return x ? [{ ...m, name: x.name, place: x.place }] : l.includes(m) ? [] : [m]; });      // the organiser may have corrected the name; what the server no longer knows is forgotten
}

/* ---------- sending what is finished ---------- */
/** The name form: over the page if there is no name yet, or if the server did not take it. `sending`: the request that is on its way. */
export const form = $state({ name: "", village: "", why: "", busy: false, sending: "" });
/** `again`: it was refused because of its name. `asked`: somebody wanted to see that form, so leaving it gives the entry up. */
let pending: { req: string; answers: Answer[]; helped: number; round?: string; again?: JoinBody; asked?: boolean } | null = null;
export const why = (code: string) => (W.event.why as Record<string, string>)[code] ?? W.event.whyElse;

/** One tap sends the finished answers. They belong to the round of this moment, however long the form stays open. */
export function roll() {
  if (form.busy) return; hush(); const { name, village } = person.now;
  pending = { req: uid(), answers: [...round.answers], helped: round.helped.filter(Boolean).length, round: view?.round ?? seen()?.round };
  Object.assign(form, { name, village, why: "" }); if (name) void send(); else ui.form = true;
}
/** Refused because of the name: correct it and send it again. */
function correctName(entry: JoinBody, code: string, asked = false) {
  pending = { req: entry.req, answers: unpack(entry.answers), helped: entry.helped, round: entry.round, again: entry, asked };
  Object.assign(form, { name: entry.name, village: entry.village, why: why(code) }); ui.form = true;
}
const offered = new Set<string>();
/** The form comes by itself once, as soon as nobody is in the middle of something. */
function offerName() {
  if (!refused.now.length || asking() || ui.form || ui.gate || ui.roll || ui.prefs || form.busy) return;
  const r = refused.now.find(r => r.entry && !offered.has(r.entry.req)); if (r) { offered.add(r.entry!.req); correctName(r.entry!, r.why); }
}
/** The line about what was refused has been read. If only a name is wrong, the form comes back. */
export function understood() { refused.now = refused.now.filter(r => r.entry); const r = refused.now[0]; if (r && !form.busy) correctName(r.entry!, r.why, true); }
export function dropForm() {
  const p = pending; ui.form = false; pending = null; if (p?.asked) refused.now = refused.now.filter(r => r.entry?.req !== p.req); hold();
}
/** It is kept on the phone first and only then sent, with the same request id every time: nothing is lost if the page is closed or
 *  the reply does not come, and nothing arrives twice. */
export async function send() {
  const p = pending, name = clean(form.name), village = clean(form.village); if (!p || form.busy || !name || ON_GROUPS && !village) return;
  const entry: JoinBody = { req: p.req, ...(p.round && { round: p.round }), name, village, answers: pack(p.answers), helped: p.helped };
  form.busy = true; form.why = ""; form.sending = p.req; outbox.now = [...outbox.now.filter(e => e.req !== p.req), entry]; refused.now = refused.now.filter(r => r.entry?.req !== p.req);
  const r = await backend.ask<JoinReply>("join", entry); form.busy = false; form.sending = "";
  if (!r.later) outbox.now = outbox.now.filter(e => e.req !== p.req);
  if (r.ok) { remember(entry, r.ok); queue.push({ id: r.ok.id, name }); } else if (r.error && (p.again || pending !== p)) refuse(entry, r.error);
  if (pending !== p) return;                                                     // a new round has begun meanwhile
  if (r.error) { form.why = why(r.error); ui.form = true; sounds.nudge(); return; }
  pending = null; ui.form = false; if (!p.again) finished(village);
  ui.roll = { answers: p.answers, kept: !!r.later, guest: !!r.ok?.guest }; if (r.ok) backend.take(r.ok.view); if (!ui.roll) return;
  sounds.blessing(); petals();
}
/** Not taken, and that is said. Only if the name is wrong can it be corrected and sent again. */
const refuse = (entry: JoinBody, why: string) => { refused.now = [...refused.now, { name: entry.name, why, ...((why === "name_used" || why === "bad_name") && { entry }) }]; };
/** Sent: the next person can play on the same phone. */
function finished(village: string) { setPerson("", village); newRun(); P.anew(); }
const remember = (e: JoinBody, d: JoinReply) => {
  const m: MyEntry = { id: d.id, token: d.token, place: d.place, name: e.name, answers: e.answers, ...(d.guest && { guest: true as const }) };
  sent.now = [...sent.now.filter(x => x.id !== m.id), m].slice(-60);
};
let flushing = false;
/** What could not be sent goes as soon as there is a signal. */
export async function flush() {
  if (!ONLINE || flushing) return; flushing = true; outbox.again();
  for (const e of unsent()) {
    const r = await backend.ask<JoinReply>("join", e); if (r.later) break; backend.wake();                                // there is a signal again: the line need not wait its turn
    outbox.now = outbox.now.filter(x => x.req !== e.req);
    const shown = ui.roll?.kept && pack(ui.roll.answers as Answer[]) === e.answers ? ui.roll : null;                      // the page still says that they are kept
    if (r.ok) {
      remember(e, r.ok); const guest = !!r.ok.guest; if (shown) { ui.roll = { ...shown, kept: false, guest }; queue.push({ id: r.ok.id, name: e.name }); }
      backend.take(r.ok.view); if (guest && !ui.roll) say(W.event.roll.guest, 9000); void askMine();
    } else { refuse(e, r.error!); if (shown) { ui.roll = null; show("lobby"); } }
  }
  flushing = false;
}

/* ---------- the clock: the server's time, so a wrong phone clock does no harm ---------- */
export const clock = ON_TOGETHER ? clockIn(W.event.calendar, W.digits, quiz.event.zone) : null!;
let asked = 0, lastSec = -1;
function tick() {
  const start = counting(), ms = start - now(), sec = start ? Math.ceil(ms / 1000) : Math.floor(now() / 1000); if (sec === lastSec) return; lastSec = sec;
  time.now = now(); time.left = start ? ms : 0; offerName();
  if (start && !ui.gate && at("lobby") && sec <= 10 && sec > 0) { sounds.drum(0, .6); sounds.small(0, .08); }
  if (start && ms < -2000 && Date.now() - asked > 4000) { asked = Date.now(); backend.refresh(); }
}
/** Shown until six seconds after zero; then something is wrong, and no wrong number is better. */
export const countdown = () => { void time.now; const s = counting(); return s && !canPlay() && s - now() > -6000 ? Math.max(0, s - now()) : null; };

/* ---------- the line under the header ---------- */
export type Notice = { bad: Kept["refused"] } | { text: string } | null;
export function notice(): Notice {
  if (!ONLINE) return null; const bad = refused.now, n = unsent().length, L = W.event.lobby;
  if (bad.length) return { bad }; if (n) return { text: fill(W.event.notice.outbox, n) };
  if (at("lobby") || at("board") || at("own") && view?.state === "revealed" || !view) return null;             // the page says it itself
  if (counting()) return { text: `${L.until}: ${clock.left((void time.now, counting() - now()))}` };
  if (view.state === "waiting") return { text: W.event.notice.soon }; if (view.state === "revealed") return { text: L.results };
  if (view.state === "closed") { const c = ON_DRAW ? caught() : 0; return { text: !ON_DRAW ? W.event.notice.over : c ? fill(W.sun.caught, c * 10) : W.sun.soon }; }
  return null;
}
/** Sent from here and in the contest: what came too late cannot be drawn. */
export const contest = () => sent.now.filter(m => m.answers && !m.guest);
/** How often the draw has hit something sent from this phone. */
export const caught = () => contest().reduce((n, m) => n + (view?.spins ?? []).slice(0, board.shown).filter(s => m.answers?.[s.q] === s.a).length, 0);
export const typing = () => at("lobby") && !person.now.name && (canPlay() || (view?.state ?? "waiting") === "waiting");
/** Who waits here now: names, and how many. */
export const waiting = () => { const l = view?.lobby; return !ONLINE ? { n: view?.count ?? 0, names: demo?.names() ?? [] } : view?.state === "waiting" && l ? { n: l.n, names: l.names } : { n: 0, names: [] }; };
export const demoAdd = () => demo?.add();

export function startEvent() {
  // the page was closed while the answers were on their way: they are in the outbox, so they are not a game to go on with
  if (P.done() === N && outbox.now.some(e => e.answers === pack(round.answers))) { finished(person.now.village); if (at("build")) show("lobby"); }
  backend.start({ view: apply, note: announce, opened: () => { here(); tellFirsts(); void flush(); } });
  setInterval(tick, 200);
  // the countdown ran out while there was no signal: begin anyway
  let knew = canPlay(); setInterval(() => { const p = canPlay(); if (p === knew) return; knew = p; if (p && at("lobby") && !ui.gate && !backend.linked && person.now.name && counting()) { sounds.call(0); play(); } }, 700);
  if (!ONLINE) return;
  setInterval(() => { if (unsent().length) void flush(); }, 20000); addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void flush(); });
}
/** The menu is away while somebody plays, or has only to say a name and wait. */
export const menu = () => !at("build") && !(at("lobby") && ONLINE && !myEntries().length && (canPlay() || (view?.state ?? "waiting") === "waiting"));
export const countOf = () => view?.count ?? 0;
