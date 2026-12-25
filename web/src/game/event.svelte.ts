// The event as this phone knows it: what the server says, who plays here, and the wheels that were sent from here.
import type { JoinBody, JoinReply, Joined, MineReply, View } from "../../../engine/protocol";
import { LETTERS, unpack, type Answer } from "../../../engine/rules";
import { clockIn, clean, groupList, searchBy, tagFor } from "../../../engine/text";
import { N, W, fill, quiz } from "../facts";
import { backend, demo } from "../services/backend";
import { ONLINE, uid } from "../services/env";
import { sounds } from "../services/sound";
import { store, type Kept, type MyWheel } from "../services/store";
import { asking, at, petals, round, ui } from "./state.svelte";
import { announce, hush } from "./story.svelte";
import * as P from "./play.svelte";
import { mine as firstAnswers, newRun } from "./others.svelte";
import { board, live, results, sunView } from "./board.svelte";
import { enter, openGate, show } from "./flow.svelte";

/* ---------- what is kept on the phone. In demo mode the wheels are only in memory ---------- */
function kept<K extends keyof Kept>(k: K, first: Kept[K], real = true) {
  let v = $state.raw(ON_TOGETHER && real ? store.get(k, first) : first);
  if (ON_TOGETHER && real) addEventListener("storage", e => { if (e.key === quiz.storage + k) v = store.get(k, first); });      // another window of the same phone
  return { get now() { return v; }, set now(x: Kept[K]) { v = x; if (real) store.set(k, x); }, again() { v = store.get(k, first); } };
}
export const person = kept("me", { name: "", village: "" }), sent = kept("mine", [], ONLINE), outbox = kept("outbox", [], ONLINE), refused = kept("refused", [], ONLINE);
/** Own wheels that still have to roll into the temple. */
export const queue: Joined[] = [];
/** The screen with everybody's wheels: somebody's wheel arrives; the number has changed. */
export const place = { arrive: (_: Joined) => {}, settle: () => {} };

/* ---------- the server's word ---------- */
let view = $state.raw<View | null>(null), skew = 0;
export const event = { get view() { return view; } };
const boot = Date.now(), HALF_DAY = 432e5;
export const now = () => Date.now() + skew;
/** The clock as shown: changes once a second. */
export const time = $state({ now: Date.now(), left: 0 });
const seen = () => store.get("seen", null);

/** Normally the server says when it starts. Without a signal the phone goes by what it last heard, and by the countdown it already has. */
export function canPlay(): boolean {
  if (!ONLINE) return true; void time.now;
  const old = view ? null : seen(); if (!view && (!old || Date.now() - old.at > HALF_DAY)) return Date.now() - boot > 15000;
  const v = view ?? old!; if (!view && v.state === "waiting" && !v.start) return false;
  return v.state === "open" || v.state === "waiting" && !!v.start && !backend.linked && Date.now() + (view ? skew : old!.skew) > v.start + 1500;
}
/** Closed, but nothing has been revealed yet: a full wheel can still be sent. */
export const canRoll = () => canPlay() || !!view && view.state === "closed" && !view.spins.length && P.done() === N;
/** The moment of the start, or 0. */
export const counting = () => ONLINE && view?.state === "waiting" && view.start || 0;

/** A new round: the wheels and answers of the old one are forgotten. A wheel that was not sent yet is refused by the server, and that is said. */
function forget() { sent.now = []; newRun(); if (round.answers.some(a => a != null)) P.newWheel(); }

function apply(v: View, joined?: Joined) {
  const was = view, before = was?.round ?? seen()?.round, n = v.spins.length, turned = was?.state !== v.state; view = v; skew = v.now - Date.now();
  if (v.state !== "revealed") { results.now = null; board.raced = false; }
  if (ONLINE) {
    store.set("seen", { state: v.state, start: v.start, skew, at: Date.now(), round: v.round });
    if (before && before !== v.round || v.state === "waiting" && !v.count && (sent.now.length || P.done())) forget();
  }
  // it begins: everybody in the lobby starts together
  if (was?.state === "waiting" && v.state === "open") {
    const closed = ui.gate; tick(); if (closed && was.start) enter(); else if (!closed) sounds.call(0);
    if (person.now.name) setTimeout(() => { if (!ui.gate && at("lobby") && canPlay()) play(); }, closed ? 2700 : 1100);
  }
  hold(); if (at("own") && (turned || !myWheels().length)) board.own();
  if (!was || n < board.shown) board.shown = n;
  const own = joined && sent.now.some(m => m.id === joined.id); if (at("place") && joined && !own) place.arrive(joined); else place.settle();
  const news = !!was && (n > board.shown || turned && v.state === "revealed");
  if (news && ui.gate) openGate(false);
  if (news && !at("board") && !ui.form) { ui.roll = null; show("board"); return; }                                  // every phone sees the spin together
  if (was && turned && v.state === "waiting" && (at("board") || at("own") || at("place")) && !ui.form) { ui.roll = null; show("lobby"); return; }
  if (at("board")) { if (turned || n < (was?.spins.length ?? 0)) live(); else if (n > (was?.spins.length ?? 0)) sunView(); }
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
export const isTag = (s: string) => !!s && s === lastTag;

/* ---------- own wheels ---------- */
export interface Own { id: string; name: string; answers: string; place: number }
export const myWheels = (): Own[] => [...sent.now, ...outbox.now.map(e => ({ id: e.req, name: e.name, answers: e.answers, place: 0 }))].filter(m => m.answers);
export const resultOf = (id: string) => results.now?.mine.find(m => m.id === id && (m.rank || m.guest && m.answers)) ?? null;
export async function askMine() {
  const l = sent.now; if (!ONLINE || !l.length || view?.state !== "revealed") return;
  const r = await backend.ask<MineReply>("mine", { list: l.map(({ id, token }) => ({ id, token })) }); if (!r.ok || (view as View | null)?.state !== "revealed") return;
  results.now = r.ok; const by = new Map(r.ok.mine.map(m => [m.id, m]));
  sent.now = sent.now.flatMap(m => { const x = by.get(m.id); return x ? [{ ...m, place: x.place }] : l.includes(m) ? [] : [m]; });      // a wheel the server no longer knows is forgotten
}

/* ---------- sending a finished wheel ---------- */
/** The name form: over the page if there is no name yet, or if the server did not take it. */
export const form = $state({ name: "", village: "", why: "", busy: false });
let pending: { req: string; answers: Answer[]; helped: number; round?: string; again?: JoinBody } | null = null;
export const why = (code: string) => (W.event.why as Record<string, string>)[code] ?? W.event.whyElse;

/** One tap rolls the finished wheel. */
export function roll() {
  hush(); const { name, village } = person.now;
  pending = { req: uid(), answers: [...round.answers], helped: round.helped.filter(Boolean).length }; Object.assign(form, { name, village, why: "" });
  if (name) void send(); else ui.form = true;
}
/** A wheel that was refused because of its name: correct it and send it again. */
export function correctName(entry: JoinBody, code: string) {
  pending = { req: entry.req, answers: unpack(entry.answers), helped: entry.helped, round: entry.round, again: entry };
  Object.assign(form, { name: entry.name, village: entry.village, why: why(code) }); ui.form = true;
}
export function dropForm() { ui.form = false; pending = null; hold(); }
export async function send() {
  const p = pending, name = clean(form.name), village = clean(form.village); if (!p || form.busy || !name || ON_GROUPS && !village) return;
  const known = p.round ?? view?.round ?? seen()?.round, entry: JoinBody = { req: p.req, ...(known && { round: known }), name, village, answers: p.answers.map(a => a == null ? "-" : LETTERS[a]).join(""), helped: p.helped };
  form.busy = true; form.why = ""; const r = await backend.ask<JoinReply>("join", entry); form.busy = false; if (pending !== p) return;
  if (r.error) { form.why = why(r.error); ui.form = true; sounds.nudge(); return; }
  if (r.later) outbox.now = [...outbox.now.filter(e => e.req !== entry.req), entry];
  else { remember(entry, r.ok!); queue.push({ id: r.ok!.id, name }); }
  pending = null; ui.form = false; if (p.again) refused.now = refused.now.filter(x => x.entry?.req !== p.req); else { setPerson("", village); newRun(); P.newWheel(); }
  ui.roll = { answers: p.answers, kept: !!r.later, guest: !!r.ok?.guest }; if (r.ok) apply(r.ok.view); if (!ui.roll) return;
  sounds.blessing(); petals();
}
const remember = (e: JoinBody, d: JoinReply) => {
  const m: MyWheel = { id: d.id, token: d.token, place: d.place, name: e.name, answers: e.answers, ...(d.guest && { guest: true as const }) };
  sent.now = [...sent.now.filter(x => x.id !== m.id), m].slice(-60);
};
let flushing = false;
/** Wheels that could not be sent are sent as soon as there is a signal. */
export async function flush() {
  if (!ONLINE || flushing) return; flushing = true; outbox.again();
  for (const e of outbox.now) {
    const r = await backend.ask<JoinReply>("join", e); if (r.later) break;
    outbox.now = outbox.now.filter(x => x.req !== e.req);
    if (r.ok) { remember(e, r.ok); apply(r.ok.view); }
    else {
      const wrong = r.error === "name_used" || r.error === "bad_name"; refused.now = [...refused.now, { name: e.name, why: r.error!, ...(wrong && { entry: e }) }];
      if (wrong && !asking() && !ui.form && !ui.gate) correctName(e, r.error!);
    }
  }
  flushing = false;
}

/* ---------- the clock: the server's time, so a wrong phone clock does no harm ---------- */
export const clock = ON_TOGETHER ? clockIn(W.event.calendar, W.digits, quiz.event.zone) : null!;
let asked = 0, lastSec = -1;
function tick() {
  const start = counting(), ms = start - now(), sec = start ? Math.ceil(ms / 1000) : Math.floor(now() / 1000); if (sec === lastSec) return; lastSec = sec;
  time.now = now(); time.left = start ? ms : 0;
  if (start && !ui.gate && at("lobby") && sec <= 10 && sec > 0) { sounds.drum(0, .6); sounds.small(0, .08); }
  if (start && ms < -2000 && Date.now() - asked > 4000) { asked = Date.now(); backend.refresh(); }
}
/** Shown until six seconds after zero; then something is wrong, and no wrong number is better. */
export const countdown = () => { void time.now; const s = counting(); return s && !canPlay() && s - now() > -6000 ? Math.max(0, s - now()) : null; };

/* ---------- the line under the header ---------- */
export type Notice = { bad: Kept["refused"] } | { text: string } | null;
export function notice(): Notice {
  if (!ONLINE) return null; const bad = refused.now, n = outbox.now.length, L = W.event.lobby;
  if (bad.length) return { bad }; if (n) return { text: fill(W.event.notice.outbox, n) };
  if (at("lobby") || at("board") || at("own") && view?.state === "revealed" || !view) return null;             // the page says it itself
  if (counting()) return { text: `${L.until}: ${clock.left((void time.now, counting() - now()))}` };
  if (view.state === "waiting") return { text: W.event.notice.soon }; if (view.state === "revealed") return { text: L.results };
  if (view.state === "closed") { const c = ON_SUNWHEEL ? caught() : 0; return { text: !ON_SUNWHEEL ? W.event.notice.over : c ? fill(W.sun.caught, c * 10) : W.sun.soon }; }
  return null;
}
/** How often the Sun wheel has stopped on a wheel of this phone. */
export const caught = () => sent.now.reduce((n, m) => n + (view?.spins ?? []).slice(0, board.shown).filter(s => m.answers?.[s.q] === s.a).length, 0);
export const typing = () => at("lobby") && !person.now.name && (canPlay() || (view?.state ?? "waiting") === "waiting");
/** Who waits here now: names, and how many. */
export const waiting = () => { const l = view?.lobby; return !ONLINE ? { n: view?.count ?? 0, names: (view?.recent ?? []).map(r => r.name) } : view?.state === "waiting" && l ? { n: l.n, names: l.names } : { n: 0, names: [] }; };
export const demoAdd = () => demo?.add();

export function startEvent() {
  backend.start({ view: apply, note: announce, opened: () => { here(); tellFirsts(); void flush(); } });
  setInterval(tick, 200);
  // the countdown ran out while there was no signal: begin anyway
  let knew = canPlay(); setInterval(() => { const p = canPlay(); if (p === knew) return; knew = p; if (p && at("lobby") && !ui.gate && !backend.linked && person.now.name && view?.state === "waiting") { sounds.call(0); play(); } }, 700);
  if (!ONLINE) return;
  setInterval(() => { if (outbox.now.length) void flush(); }, 20000); addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void flush(); });
  if (refused.now.some(r => r.entry)) { const r = refused.now.find(r => r.entry)!; setTimeout(() => { if (!asking() && !ui.form && !ui.gate) correctName(r.entry!, r.why); }, 1500); }
}
/** The menu is away while somebody plays, or has only to say a name and wait. */
export const menu = () => !at("build") && !(at("lobby") && ONLINE && !myWheels().length && (canPlay() || (view?.state ?? "waiting") === "waiting"));
export const countOf = () => view?.count ?? 0;
