// One Durable Object holds the whole event, so two entries can never race each other.
//
// How it stays inside the free plan:
// - everything is answered from memory; the database is read once per wake-up and written only when something changes
// - sockets hibernate: a quiet hour costs nothing. Timers are short, because a running timer keeps the object awake
// - phones and the organiser do everything over their one socket (a message costs a twentieth of a request)
// - only what changed goes out, and the organiser's page is told instead of asking every five seconds
import { DurableObject } from "cloudflare:workers";
import { VILLAGES } from "../../data/villages";
import { Party, Refuse } from "../../engine/party";
import { BLANK, LIMITS, isPacked, isRunId } from "../../engine/rules";
import { clean, same, whoKey } from "../../engine/text";
import { countOthers, mergeFirsts } from "../../engine/others";
import type { Call, Desk, Joined, Lobby, Push, Reply, Stats, View } from "../../engine/protocol";
import { SqlShelf } from "./shelf";
import { Limiter } from "./limit";
import { Door, hex } from "./desk";
import { json, type Env } from "./http";

const MAX_SCREENS = 1500, CROWD_MS = 500, STATS_MS = 2500, SAVE_MS = 8000, DESK_MS = 4000;
/** Kept with each socket, also while the object sleeps. */
interface Seat { ip: string; at?: number; name?: string; village?: string; lamps: number; sent: number; runs: number; desk?: boolean }
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export class Game extends DurableObject<Env> {
  private readonly party: Party;
  private readonly door: Door;
  private readonly limit = new Limiter();
  /** The first answers of every phone that is playing. Saved together, as one row. */
  private readonly firsts: Map<string, string>;
  private stats: Stats | null = null;
  /** What every phone has been told. Null after waking up: then the next change sends everything once. */
  private shown: View | null = null;
  private timers: Partial<Record<"crowd" | "stats" | "save" | "desk", ReturnType<typeof setTimeout>>> = {};

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const shelf = new SqlShelf(ctx.storage, whoKey), { wheels, meta } = shelf.load();
    const key = () => { const k = String(env.ANSWER_KEY || "").replace(/[^A-Da-d]/g, "").toUpperCase(); return k.length === BLANK.length ? k : null; };
    this.party = new Party(shelf, wheels, meta, { key, villages: VILLAGES, token: () => hex(16), random });
    this.door = new Door(String(env.ADMIN_PIN || ""), this.party, this.limit);
    this.firsts = new Map(Object.entries(JSON.parse(meta.get("firsts") || "{}") as Record<string, string>));
    this.stats = this.counted();
  }

  /* ---------- ways in ---------- */
  async fetch(req: Request): Promise<Response> {
    try {
      const url = new URL(req.url), path = url.pathname.slice(5), ip = req.headers.get("cf-connecting-ip") || "local";
      this.tick();
      if (path === "live") return this.welcome(url, ip);
      if (path === "state") return json(this.view());
      const text = await req.text();
      if (text.length > 6000) throw new Refuse("too_big", 413);
      let body: unknown; try { body = JSON.parse(text); } catch { throw new Refuse("bad"); }
      const { data, status } = await this.answer(path, body, (req.headers.get("authorization") || "").replace(/^Bearer /, ""), ip);
      return json(data, status);
    } catch (e) { const f = failure(e); return json({ error: f.error }, f.status); }
  }
  /** Join, own results, organiser: the same over the socket and over HTTP. */
  private async answer(path: string, body: unknown, auth: string, ip: string, seat?: WebSocket): Promise<{ data: unknown; status: number }> {
    if (!body || typeof body !== "object") throw new Refuse("bad");
    if (path === "join") {
      const { wheel, fresh } = this.party.join(body, Date.now(), () => this.limit.hit("join:" + ip, 120, 60000));
      if (fresh) { this.publish({ id: wheel.id, name: wheel.name }); if (wheel.src === "paper") this.later("stats"); }
      return { data: this.party.reply(wheel, this.view()), status: fresh ? 201 : 200 };
    }
    if (path === "mine") return { data: this.party.mine(body), status: 200 };
    if (path === "admin") return { data: await this.admin(body as Record<string, unknown>, auth, ip, seat), status: 200 };
    throw new Refuse("not_found", 404);
  }

  private async admin(b: Record<string, unknown>, auth: string, ip: string, seat?: WebSocket) {
    const now = Date.now(), p = this.party, mark = await this.door.check(auth, ip, now); let pass: string | undefined;
    switch (b.do) {
      case "list": break;
      case "login": pass = await this.door.signIn(now); break;
      case "logout": this.door.signOut(mark, !!b.all, now); for (const w of b.all ? this.desks() : seat ? [seat] : []) this.sit(w, { desk: false }); return { bye: true };
      case "open": p.open(); break;
      case "close": p.close(); break;
      case "reveal": p.reveal(); break;
      case "countdown": p.countdown(Number(b.at), now); break;
      case "stop_countdown": p.stopCountdown(); break;
      case "spin": p.spin(b.n); break;
      case "unspin": p.unspin(b.n); break;
      case "note": {                                          // a line on every open phone; nothing is stored
        const note = clean(b.text); if (!note || note.length > LIMITS.note) throw new Refuse("bad_text");
        const s = JSON.stringify({ note }); for (const w of this.phones()) send(w, s); break;
      }
      case "places": p.setPlaces(b.list); break;
      case "edit": p.edit(b); break;
      case "remove": p.remove(b.id); this.later("stats"); break;
      case "reset": if (b.confirm !== "DELETE ALL") throw new Refuse("confirm"); p.reset(); break;
      default: throw new Refuse("bad");
    }
    if (seat) this.sit(seat, { desk: true });
    if (p.over() || b.do === "reset") this.forget();
    await this.setClock(); this.publish();
    return { ...this.desk(), ...(pass ? { pass } : {}) };
  }

  /* ---------- the countdown ---------- */
  private async setClock() {
    const at = this.party.start || null, was = await this.ctx.storage.getAlarm();
    if (at === was) return;
    if (at) await this.ctx.storage.setAlarm(at); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() { this.tick(); await this.setClock(); }
  private tick() {
    if (this.party.due(Date.now())) this.publish();
    else if (this.party.over()) { this.forget(); this.publish(); }
  }

  /* ---------- what is told ---------- */
  private view(): View { return this.party.view(Date.now(), { lobby: () => this.crowd(), stats: this.stats }); }
  private desk(): Desk {
    const { lobby: _, ...v } = this.view();
    return { ...v, key: !!this.keySet(), screens: this.phones().length, lobby: this.crowd().n, entries: this.party.entries(), typed: this.party.typed() };
  }
  private keySet() { return String(this.env.ANSWER_KEY || "").replace(/[^A-Da-d]/g, "").length === BLANK.length; }

  /** Tells every phone what has changed since the last time. */
  private publish(joined?: Joined) {
    const v = this.view(), was = this.shown; this.shown = v; this.later("desk");
    const patch: Partial<Record<keyof View, unknown>> = {};
    if (was) for (const k of new Set([...Object.keys(v), ...Object.keys(was)]) as Set<keyof View>)
      if (k !== "now" && JSON.stringify(v[k]) !== JSON.stringify(was[k])) patch[k] = v[k] ?? null;
    const keys = Object.keys(patch); if (was && !keys.length && !joined) return;
    const small = !!was && !joined && keys.every(k => k === "lobby" || k === "stats"), extra = joined ? { joined } : {};
    const news = JSON.stringify(was ? { patch: { now: v.now, ...patch }, ...extra } : { view: v, ...extra });
    // pages of v1.0 that are still open on a phone: they know the whole view, or lobby and stats alone
    let whole: string | undefined; const old = () => whole ??= JSON.stringify({ ...v, ...extra });
    for (const w of this.phones()) {
      if (this.ctx.getTags(w).includes("v2")) send(w, news);
      else if (!small) send(w, old());
      else for (const k of keys) if (patch[k as keyof View]) send(w, JSON.stringify({ [k]: patch[k as keyof View] }));
    }
  }
  /** Many things happen together at the event, so each kind of news waits a moment and goes out once. */
  private later(what: "crowd" | "stats" | "save" | "desk") {
    if (this.timers[what] || what === "desk" && !this.desks().length) return;
    const go = { crowd: () => { if (this.party.state === "waiting") this.publish(); else this.later("desk"); },
      stats: () => { this.stats = this.counted(); this.publish(); },
      save: () => { if (this.party.state === "open" && this.firsts.size) this.party.set("firsts", JSON.stringify(Object.fromEntries(this.firsts))); },
      desk: () => { const s = JSON.stringify({ desk: this.desk() } satisfies Push); for (const w of this.desks()) send(w, s); } }[what];
    this.timers[what] = setTimeout(() => { delete this.timers[what]; go(); }, { crowd: CROWD_MS, stats: STATS_MS, save: SAVE_MS, desk: DESK_MS }[what]);
  }

  /* ---------- sockets ---------- */
  private welcome(url: URL, ip: string) {
    const desk = url.searchParams.has("desk"), v2 = url.searchParams.get("v") === "2";
    if (this.ctx.getWebSockets().length >= MAX_SCREENS) throw new Refuse("full", 503);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [desk ? "desk" : v2 ? "v2" : "v1"]);
    server.serializeAttachment({ ip, lamps: 0, sent: 0, runs: 0 } satisfies Seat);
    if (!desk) { const v = this.shown ? { ...this.shown, now: Date.now() } : this.view(); send(server, JSON.stringify(v2 ? { view: v } : v)); this.later("desk"); }
    return new Response(null, { status: 101, webSocket: client });
  }
  private phones() { return this.ctx.getWebSockets().filter(w => !this.ctx.getTags(w).includes("desk")); }
  private desks() { return this.ctx.getWebSockets("desk").filter(w => this.seat(w).desk); }
  private seat(w: WebSocket): Seat { return { ip: "local", lamps: 0, sent: 0, runs: 0, ...w.deserializeAttachment() as Partial<Seat> | null }; }
  private sit(w: WebSocket, change: Partial<Seat>) { w.serializeAttachment({ ...this.seat(w), ...change }); }

  async webSocketMessage(w: WebSocket, m: string | ArrayBuffer) {
    if (typeof m !== "string" || m.length > 6500) return;
    let d: Record<string, unknown>; try { d = JSON.parse(m); } catch { return; }
    if (!d || typeof d !== "object") return;
    if (typeof d.call === "string") return this.called(w, d as unknown as Call);
    if (m.length > 600) return;
    if ("firsts" in d) this.first(w, d); else if ("lobby" in d) this.lamp(w, d.lobby);
  }
  private async called(w: WebSocket, c: Call) {
    if (typeof c.id !== "number") return;
    let r: Reply;
    try { this.tick(); r = { re: c.id, ok: (await this.answer(c.call, c.body, String(c.auth || ""), this.seat(w).ip, w)).data }; }
    catch (e) { r = { re: c.id, ...failure(e) }; }
    send(w, JSON.stringify(r));
  }
  webSocketClose(w: WebSocket) { try { w.close(); } catch { /* already gone */ } this.left(w); }
  webSocketError(w: WebSocket) { this.left(w); }
  private left(w: WebSocket) { if (this.ctx.getTags(w).includes("desk")) return; if (this.seat(w).name) this.later("crowd"); this.later("desk"); }

  /* ---------- the lobby: who is waiting on an open screen. Nothing is stored; closing the page puts the lamp out ---------- */
  private lamp(w: WebSocket, l: unknown) {
    const s = this.seat(w); if (s.lamps >= 40) return;
    const o = (l && typeof l === "object" ? l : {}) as { name?: unknown; village?: unknown }, name = clean(o.name), village = clean(o.village);
    const ok = same(name) && same(village) && name.length <= LIMITS.name && village.length <= LIMITS.name;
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
    for (const s of all) { const k = same(s.village!), g = near.get(k) || { v: s.village!, n: 0 }; g.n++; near.set(k, g); }
    return { n: all.length, names: all.slice(0, 24).map(s => s.name!), villages: [...near.values()].sort((a, b) => b.n - a.n).slice(0, 7).map(g => g.v) };
  }

  /* ---------- how many others chose the same ---------- */
  /** A phone sends all its first answers each time, so nothing is lost when the signal comes and goes. */
  private first(w: WebSocket, d: Record<string, unknown>) {
    if (!isRunId(d.run) || !isPacked(d.firsts)) return;
    this.tick(); const s = this.seat(w), old = this.firsts.get(d.run);
    if (s.sent >= 800 || this.party.state !== "open" || !old && (s.runs >= 30 || this.firsts.size >= LIMITS.wheels)) return;
    this.sit(w, { sent: s.sent + 1, runs: s.runs + (old ? 0 : 1) });
    const next = old ? mergeFirsts(old, d.firsts) : d.firsts; if (next === old) return;
    this.firsts.set(d.run, next); this.later("stats"); this.later("save");
  }
  private counted(): Stats | null {
    const paper = this.party.wheels.filter(w => w.src === "paper").map(w => w.answers);
    return this.firsts.size || paper.length ? countOthers([...this.firsts.values(), ...paper]) : null;
  }
  private forget() { this.firsts.clear(); this.stats = null; }
}

const send = (w: WebSocket, s: string) => { try { w.send(s); } catch { /* the phone has gone */ } };
function failure(e: unknown) {
  if (e instanceof Refuse) return { error: e.code, status: e.status };
  console.error(e instanceof Error ? e.stack : e); return { error: "server", status: 500 };
}
