// One Durable Object holds the whole event, so two entries can never race each other.
//
// How it stays inside the free plan:
// - everything is answered from memory; the database is read once per wake-up and written only when something changes
// - sockets hibernate: a quiet hour costs nothing. Timers are short, because a running timer keeps the object awake
// - phones and the organiser do everything over their one socket (a message costs a twentieth of a request)
// - only what changed goes out, and the organiser's page is told instead of asking every five seconds
import { DurableObject } from "cloudflare:workers";
import { Party, Refuse } from "../../engine/party";
import { LIMITS, isPacked, isRunId } from "../../engine/rules";
import { clean, same, whoKey } from "../../engine/text";
import { countOthers, mergeFirsts } from "../../engine/others";
import { CARE, DOOR, STEERING, type Command, type Desk, type Joined, type Lobby, type Push, type Seen, type Stats, type View } from "../../engine/protocol";
import type { ServerQuiz } from "./content";
import { SqlShelf } from "./shelf";
import { Limiter } from "./limit";
import { Door, hex } from "./desk";
import { json, openDesk, type Env } from "./http";
import { oldDesk, oldView } from "./version1";

const MAX_SCREENS = 1500, CROWD_MS = 500, ENTRIES_MS = 500, STATS_MS = 2500, SAVE_MS = 8000, DESK_MS = 4000, MESSAGE = 6500, AT_ONCE = 20, ROLL_IN = 12;
const STEERS: ReadonlySet<string> = new Set(STEERING), ORGANISER: ReadonlySet<string> = new Set([...DOOR, ...STEERING, ...CARE]);
/** Kept with each socket, also while the object sleeps. */
interface Seat { ip: string; at?: number; name?: string; village?: string; lamps: number; sent: number; runs: number; desk?: boolean }
interface Caller { ip: string; seat?: WebSocket }
type Data = Record<string, unknown>;
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export class EventServer extends DurableObject<Env> {
  private readonly party: Party;
  private readonly door: Door;
  private readonly limit = new Limiter();
  /** The first answers of every phone that is playing. Saved together, as one row. */
  private readonly firsts: Map<string, string>;
  private stats: Stats | null = null;
  /** What every phone has been told. Null after waking up: then the next change sends everything once. */
  private shown: View | null = null;
  private timers: Partial<Record<"crowd" | "entries" | "stats" | "save" | "desk", ReturnType<typeof setTimeout>>> = {};
  /** Entries that the phones have not been told of yet. */
  private arrived: Joined[] = [];
  /** Commands are carried out one after the other, in the order in which they came. */
  private line: Promise<unknown> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env, private readonly quiz: ServerQuiz) {
    super(ctx, env);
    const shelf = new SqlShelf(ctx.storage, whoKey), { entries, meta } = shelf.load();
    this.party = new Party(shelf, entries, meta, { choices: quiz.choices, groups: quiz.groups, places: quiz.places, key: () => this.key(), token: () => hex(16), random });
    this.door = new Door(String(env.ADMIN_TOTP || ""), this.party);
    this.firsts = new Map(Object.entries(JSON.parse(meta.get("firsts") || "{}") as Record<string, string>));
    this.stats = this.counted();
  }
  private key() {
    if (this.quiz.key) return this.quiz.key;
    const k = String(this.env.ANSWER_KEY || "").replace(/[^A-Da-d]/g, "").toUpperCase(); return isPacked(k, this.quiz.choices) ? k : null;
  }

  /* ---------- ways in ---------- */
  async fetch(req: Request): Promise<Response> {
    try {
      const url = new URL(req.url), old = url.pathname === "/api" ? null : url.pathname.slice(5), ip = req.headers.get("cf-connecting-ip") || "local";
      this.tick();
      if (req.headers.get("upgrade") === "websocket") return this.welcome(old ? "v1" : url.searchParams.has("desk") ? "desk" : "v2", ip, openDesk(this.env, url));
      if (old === "state") return json(oldView(this.view()));
      const text = await req.text(); if (text.length > MESSAGE) throw new Refuse("too_big", 413);
      let body: unknown; try { body = JSON.parse(text); } catch { throw new Refuse("bad"); }
      if (!old) { const told = await this.inLine(() => this.all(body, { ip })); return json([{ view: this.view() }, ...told] satisfies Push[]); }
      // version 1: one address for each thing, and the pass (or the code) in the header
      if (!body || typeof body !== "object") throw new Refuse("bad");
      const b = body as Data, pass = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
      if (old === "join" && b.src !== "phone") throw new Refuse("bad");
      const r = await this.inLine(() => old === "admin" ? this.organise(b.do === "list" ? "desk" : String(b.do), { ...b, pass }, { ip }) : this.play(old as string, b, { ip })) as Data;
      if (r.view) r.view = oldView(r.view as View);
      return json(r.entries ? { ...oldDesk(r as unknown as Desk), ...(r.pass ? { pass: r.pass } : {}) } : r, old === "join" && this.fresh ? 201 : 200);
    } catch (e) { const f = failure(e); return json({ error: f.error }, f.status); }
  }
  private inLine<T>(go: () => T | Promise<T>): Promise<T> { const next = this.line.then(go); this.line = next.catch(() => {}); return next; }

  /** A list of commands. One that is refused does not hold up the others. */
  private async all(list: unknown, who: Caller): Promise<Push[]> {
    if (!Array.isArray(list) || list.length > AT_ONCE) throw new Refuse("bad");
    const out: Push[] = [];
    for (const c of list as Partial<Command>[]) {
      const re = c && Number.isInteger(c.id) ? c.id! : 0;
      try {
        const what = String(c?.do), data = c?.data && typeof c.data === "object" ? c.data as Data : {}; this.tick();
        const ok = await (ORGANISER.has(what) ? this.organise(what, data, who, true) : this.play(what, data, who)); out.push({ re, ok });
      } catch (e) { out.push({ re, ...failure(e) }); }
    }
    return out;
  }

  /* ---------- players ---------- */
  private fresh = false;
  private play(what: string, d: Data, { ip, seat }: Caller): unknown {
    if (what === "join") {
      const { entry, fresh } = this.party.join(d, Date.now(), () => this.limit.hit("join:" + ip, 120, 60000)); this.fresh = fresh;
      if (fresh) { this.arrived.push({ id: entry.id, name: entry.name }); this.later("entries"); }
      return this.party.reply(entry, this.view());
    }
    if (what === "mine") return this.party.mine(d);
    if (what === "lamp") { if (seat) this.lamp(seat, d); return true; }
    if (what === "firsts") { if (d.round === this.party.round) this.first(d, seat, ip); return true; }
    throw new Refuse("bad");
  }

  /* ---------- the organiser ---------- */
  /** `careful`: the command says what its page showed, and is refused if that is no longer so. */
  private async organise(what: string, d: Data, { ip, seat }: Caller, careful = false) {
    const now = Date.now(), p = this.party, mark = what === "login" ? "" : await this.door.check(String(d.pass ?? ""), now); let pass: string | undefined;
    if (!(DOOR as readonly string[]).includes(what) && careful) {
      const seen = (d.seen && typeof d.seen === "object" ? d.seen : {}) as Partial<Seen>;
      p.expect(STEERS.has(what) ? { state: seen.state ?? "none" as Seen["state"], spins: seen.spins ?? -1, round: seen.round } : { round: seen.round });
    }
    switch (what) {
      case "desk": break;
      case "login": pass = await this.door.signIn(String(d.code ?? d.pass ?? ""), ip, now); break;
      case "logout": this.door.signOut(mark, !!d.all, now); for (const w of d.all ? this.desks() : seat ? [seat] : []) this.sit(w, { desk: false }); return { bye: true };
      case "open": p.open(); break;
      case "close": p.close(); break;
      case "reveal": p.reveal(); break;
      case "countdown": p.countdown(Number(d.at), now); break;
      case "stop_countdown": p.stopCountdown(); break;
      case "spin": case "unspin": if (!this.quiz.draw) throw new Refuse("bad"); p[what](d.n); break;
      case "note": {                                          // a line on every open phone; nothing is stored
        const note = clean(d.text); if (!note || note.length > LIMITS.note) throw new Refuse("bad_text");
        const s = JSON.stringify({ note }); for (const w of this.phones()) send(w, s); break;
      }
      case "places": p.setPlaces(d.list); break;
      case "edit": p.edit(d); break;
      case "remove": p.remove(d.id); break;
      case "reset": if (d.confirm !== "DELETE ALL") throw new Refuse("confirm"); p.reset(); this.forget(); break;
      default: throw new Refuse("bad");
    }
    if (seat) this.sit(seat, { desk: true });
    this.tidy(); await this.setClock(); this.publish();
    return { ...this.desk(), ...(pass ? { pass } : {}) };
  }

  /* ---------- the countdown ---------- */
  private async setClock() {
    const at = this.party.start || null, was = await this.ctx.storage.getAlarm();
    if (at === was) return;
    if (at) await this.ctx.storage.setAlarm(at); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() { this.tick(); await this.setClock(); }
  private tick() { if (this.party.due(Date.now()) || this.tidy()) this.publish(); }
  /** The round is over once it is closed and nobody has an entry or is making one. */
  private tidy() { if (!this.party.over(this.firsts.size > 0)) return false; this.forget(); return true; }

  /* ---------- what is told ---------- */
  private view(): View { return this.party.view(Date.now(), { lobby: () => this.crowd(), stats: this.stats }); }
  private desk(): Desk {
    const { lobby: _, ...v } = this.view();
    return { ...v, key: !!this.key(), screens: this.phones().length, lobby: this.crowd().n, started: Math.max(0, this.firsts.size - this.party.arrived), crossed: this.party.crossed, entries: this.party.entries(), typed: this.party.typed() };
  }

  /** Tells every phone what has changed since the last time. */
  private publish() {
    const v = this.view(), was = this.shown, joined = this.arrived.slice(-ROLL_IN); this.shown = v; this.arrived = []; this.later("desk");
    const patch: Partial<Record<keyof View, unknown>> = {};
    if (was) for (const k of new Set([...Object.keys(v), ...Object.keys(was)]) as Set<keyof View>)
      if (k !== "now" && JSON.stringify(v[k]) !== JSON.stringify(was[k])) patch[k] = v[k] ?? null;
    const keys = Object.keys(patch); if (was && !keys.length && !joined.length) return;
    const small = !!was && !joined.length && keys.every(k => k === "lobby" || k === "stats"), extra = joined.length ? { joined } : {};
    const news = JSON.stringify(was ? { patch: { now: v.now, ...patch }, ...extra } : { view: v });
    const entry = !was && joined.length ? JSON.stringify({ patch: {}, joined }) : null;
    let whole: string | undefined; const old = () => whole ??= JSON.stringify({ ...oldView(v), ...(joined.length && { joined: joined.at(-1) }) });   // version 1 knows of one at a time
    for (const w of this.phones()) {
      if (this.ctx.getTags(w).includes("v2")) { send(w, news); if (entry) send(w, entry); }
      else if (!small) send(w, old());
      else for (const k of keys) if (patch[k as keyof View]) send(w, JSON.stringify({ [k]: patch[k as keyof View] }));
    }
  }
  /** Many things happen together at the event, so each kind of news waits a moment and goes out once. */
  private later(what: "crowd" | "entries" | "stats" | "save" | "desk") {
    if (this.timers[what] || what === "desk" && !this.desks().length) return;
    const go = { crowd: () => { if (this.party.state === "waiting") this.publish(); else this.later("desk"); },
      entries: () => { if (this.arrived.length) this.publish(); },
      stats: () => { this.stats = this.counted(); this.publish(); },
      save: () => { if (this.firsts.size) this.party.set("firsts", JSON.stringify(Object.fromEntries(this.firsts))); },
      desk: () => { const s = JSON.stringify({ desk: this.desk() } satisfies Push); for (const w of this.desks()) send(w, s); } }[what];
    this.timers[what] = setTimeout(() => { delete this.timers[what]; go(); }, { crowd: CROWD_MS, entries: ENTRIES_MS, stats: STATS_MS, save: SAVE_MS, desk: DESK_MS }[what]);
  }

  /* ---------- sockets ---------- */
  private welcome(tag: "v1" | "v2" | "desk", ip: string, open: boolean) {
    if (this.ctx.getWebSockets().length >= MAX_SCREENS) throw new Refuse("full", 503);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [tag]);
    server.serializeAttachment({ ip, lamps: 0, sent: 0, runs: 0 } satisfies Seat);
    if (tag !== "desk") { const v = this.shown ? { ...this.shown, now: Date.now() } : this.view(); send(server, JSON.stringify(tag === "v2" ? { view: v } : oldView(v))); this.later("desk"); }
    else if (open) void this.inLine(async () => { const pass = await this.door.open(Date.now()); this.sit(server, { desk: true }); send(server, JSON.stringify({ desk: { ...this.desk(), pass } } satisfies Push)); });
    return new Response(null, { status: 101, webSocket: client });
  }
  private phones() { return this.ctx.getWebSockets().filter(w => !this.ctx.getTags(w).includes("desk")); }
  private desks() { return this.ctx.getWebSockets("desk").filter(w => this.seat(w).desk); }
  private seat(w: WebSocket): Seat { return { ip: "local", lamps: 0, sent: 0, runs: 0, ...w.deserializeAttachment() as Partial<Seat> | null }; }
  private sit(w: WebSocket, change: Partial<Seat>) { w.serializeAttachment({ ...this.seat(w), ...change }); }

  async webSocketMessage(w: WebSocket, m: string | ArrayBuffer) {
    if (typeof m !== "string") return;
    let d: unknown; try { d = JSON.parse(m); } catch { return; }
    if (!d || typeof d !== "object") return;
    if (!this.ctx.getTags(w).includes("v1")) {
      let list: Push[]; try { if (m.length > MESSAGE) throw new Refuse("too_big", 413); list = await this.inLine(() => this.all(d, { ip: this.seat(w).ip, seat: w })); }
      catch (e) { const f = failure(e); list = (Array.isArray(d) ? d.slice(0, AT_ONCE) : [d]).map((c: Partial<Command> | null) => ({ re: Number(c?.id) || 0, ...f })); }
      // players' small news needs no reply
      for (const [i, r] of list.entries()) { const what = Array.isArray(d) ? (d[i] as Partial<Command> | null)?.do : ""; if ("ok" in r && (what === "lamp" || what === "firsts")) continue; send(w, JSON.stringify(r)); }
    } else if (m.length <= 600) { if ("firsts" in d) this.first(d as Data, w); else if ("lobby" in d) this.lamp(w, d.lobby); }
  }
  webSocketClose(w: WebSocket) { try { w.close(); } catch { /* already gone */ } this.left(w); }
  webSocketError(w: WebSocket) { this.left(w); }
  private left(w: WebSocket) { if (this.ctx.getTags(w).includes("desk")) return; if (this.seat(w).name) this.later("crowd"); this.later("desk"); }

  /* ---------- the lobby: who is waiting on an open screen. Nothing is stored; closing the page puts the lamp out ---------- */
  private lamp(w: WebSocket, l: unknown) {
    const s = this.seat(w); if (s.lamps >= 40) return;
    const o = (l && typeof l === "object" ? l : {}) as { name?: unknown; village?: unknown }, name = clean(o.name), village = clean(o.village);
    const ok = same(name) && (same(village) || !this.quiz.groups) && name.length <= LIMITS.name && village.length <= LIMITS.name;
    this.sit(w, { lamps: s.lamps + 1, at: s.at || Date.now(), name: ok ? name : "", village: ok ? village : "" });
    this.later("crowd");
  }
  private crowd(): Lobby {
    const by = new Map<string, Seat>(), near = new Map<string, { v: string; n: number }>();
    for (const w of this.ctx.getWebSockets()) {
      const s = w.readyState === WebSocket.OPEN ? this.seat(w) : null; if (!s?.name) continue;
      const k = whoKey(s.name, s.village!), o = by.get(k); if (!o || s.at! < o.at!) by.set(k, s);
    }
    const all = [...by.values()].sort((a, b) => b.at! - a.at!);
    for (const s of all) { const k = same(s.village!); if (!k) continue; const g = near.get(k) || { v: s.village!, n: 0 }; g.n++; near.set(k, g); }
    return { n: all.length, names: all.slice(0, 24).map(s => s.name!), villages: [...near.values()].sort((a, b) => b.n - a.n).slice(0, 7).map(g => g.v) };
  }

  /* ---------- how many others chose the same ---------- */
  /** A phone sends all its first answers each time, so nothing is lost when the signal comes and goes. */
  private first(d: Data, w?: WebSocket, ip = "") {
    if (!isRunId(d.run) || !isPacked(d.firsts, this.quiz.choices)) return;
    this.tick(); const s = w && this.seat(w), old = this.firsts.get(d.run);
    if (!s) this.limit.hit("firsts:" + ip, 600, 60000);           // a plain request
    if (s && s.sent >= 800 || this.party.state !== "open" || !old && (s && s.runs >= 30 || this.firsts.size >= LIMITS.entries)) return;
    if (s) this.sit(w, { sent: s.sent + 1, runs: s.runs + (old ? 0 : 1) });
    const next = old ? mergeFirsts(old, d.firsts) : d.firsts; if (next === old) return;
    this.firsts.set(d.run, next); this.later("save"); this.later(this.quiz.others ? "stats" : "desk");
  }
  private counted(): Stats | null { return this.quiz.others && this.firsts.size ? countOthers(this.firsts.values(), this.quiz.choices.length) : null; }
  private forget() { this.arrived = []; this.firsts.clear(); this.stats = null; }
}

const send = (w: WebSocket, s: string) => { try { w.send(s); } catch { /* the phone has gone */ } };
function failure(e: unknown) {
  if (e instanceof Refuse) return { error: e.code, status: e.status };
  console.error(e instanceof Error ? e.stack : e); return { error: "server", status: 500 };
}
