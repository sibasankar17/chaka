// The whole event: who has a wheel, what state the quiz is in, the Sun wheel, the winners.
// It lives in memory and tells a Shelf what to keep. The server gives it a database, the demo gives it nothing.
import { LETTERS, LIMITS, N, isPacked, isRunId, type Random } from "./rules";
import { clean, same, whoKey } from "./text";
import { awards, rank } from "./score";
import type { Awards, DeskEntry, JoinBody, JoinReply, Lobby, Marks, MineBody, MineReply, MyResult, Source, Spin, State, Stats, View } from "./protocol";

export interface Wheel { id: string; name: string; village: string; src: Source; answers: string; token: string; req: string; at: number; helped: number }
export interface Shelf {
  add(w: Wheel): void;
  /** All or nothing. */
  rename(list: readonly Wheel[]): void;
  remove(id: string): void;
  /** Forget every wheel, and every setting except the villages and who is signed in. */
  clear(): void;
  set(k: string, v: string | null): void;
}
export class Refuse extends Error { constructor(readonly code: string, readonly status = 400) { super(code); } }

const KEPT = new Set(["places", "passes"]);
const fits = (s: string, max = LIMITS.name) => !!same(s) && s.length <= max;

export class Party {
  private readonly byId = new Map<string, Wheel>();
  private readonly byReq = new Map<string, Wheel>();
  private readonly byWho = new Map<string, Wheel>();
  private order: Wheel[] = [];                  // in order of arrival
  private ranks: (Wheel & Marks)[] | null = null; private prizes: Awards | null = null;   // until something changes

  constructor(private readonly shelf: Shelf, wheels: readonly Wheel[], private readonly meta: Map<string, string>,
    private readonly o: { key: () => string | null; villages: readonly string[]; token: () => string; random: Random }) {
    for (const w of wheels) this.take(w);
  }

  /* ---------- settings ---------- */
  get(k: string) { return this.meta.get(k) ?? null; }
  set(k: string, v: string | null) {
    if ((this.meta.get(k) ?? null) === v) return;
    this.shelf.set(k, v); if (v === null) this.meta.delete(k); else this.meta.set(k, v);
  }
  get state() { return (this.get("state") || "waiting") as State; }
  get start() { return +(this.get("start") || 0); }
  get count() { return this.order.length; }
  get spins(): Spin[] { return JSON.parse(this.get("spins") || "[]"); }
  get places(): string[] { return JSON.parse(this.get("places") || "null") || [...this.o.villages]; }
  get wheels(): readonly Wheel[] { return this.order; }

  private take(w: Wheel) { this.order.push(w); this.byId.set(w.id, w); this.byReq.set(w.req, w); this.byWho.set(whoKey(w.name, w.village), w); this.changed(); }
  private changed() { this.ranks = this.prizes = null; }

  /* ---------- the course of the day ---------- */
  /** The countdown opens the quiz by itself, whether or not the organiser's phone is on. */
  due(now: number) { if (!this.start || now < this.start) return false; this.set("start", null); this.set("state", "open"); return true; }
  /** Closed or revealed with no wheel left means the round is over: back to the start, or every phone waits for a spin that cannot come. */
  over() { if (this.count || this.state !== "closed" && this.state !== "revealed") return false; this.reset(); return true; }
  open() {
    if (this.spins.length || this.state === "revealed") throw new Refuse("spun", 409);   // nobody joins after seeing a spin or the right answers
    this.set("start", null); this.set("state", "open");
  }
  close() { this.set("start", null); this.set("state", "closed"); }
  reveal() { this.set("start", null); this.set("state", "revealed"); this.changed(); }
  countdown(at: number, now: number) {
    at = Math.round(at);
    if (!(at > now + 3000 && at < now + 400 * 864e5)) throw new Refuse("bad_time");
    if (this.state === "open" || this.state === "revealed" || this.spins.length) throw new Refuse("cannot_count", 409);
    this.set("state", "waiting"); this.set("start", String(at));
  }
  stopCountdown() { this.set("start", null); }
  reset() {
    this.shelf.clear();
    for (const k of [...this.meta.keys()]) if (!KEPT.has(k)) this.meta.delete(k);
    this.order = []; this.byId.clear(); this.byReq.clear(); this.byWho.clear(); this.changed();
  }

  /* ---------- wheels ---------- */
  /** `guard` may refuse; a retry of a wheel that is already here never gets that far. */
  join(b: Partial<JoinBody>, now: number, guard?: () => void): { wheel: Wheel; fresh: boolean } {
    if (!isRunId(b.req)) throw new Refuse("bad");
    const old = this.byReq.get(b.req); if (old) return { wheel: old, fresh: false };
    guard?.();
    if (this.state !== "open") throw new Refuse("not_open", 409);
    const name = clean(b.name), village = clean(b.village), answers = b.answers;
    if (!fits(name) || !fits(village)) throw new Refuse("bad_name");
    if (!isPacked(answers)) throw new Refuse("bad_answers");
    if (this.count >= LIMITS.wheels) throw new Refuse("full", 409);
    const phone = +(this.get("phone") || 0) + 1; let id: string;
    if (b.src === "paper") {
      id = String(b.sheet); const n = +id.slice(1);
      if (!/^K\d{4}$/.test(id) || n < 1 || n > LIMITS.sheet) throw new Refuse("bad_sheet");
      if (this.byId.has(id)) throw new Refuse("sheet_used", 409);
    } else if (b.src === "phone") id = "P" + String(phone).padStart(4, "0");
    else throw new Refuse("bad");
    if (this.byWho.has(whoKey(name, village))) throw new Refuse("name_used", 409);
    const built = answers.replace(/-/g, "").length;
    const helped = b.src === "phone" && Number.isInteger(b.helped) ? Math.min(built, Math.max(0, b.helped!)) : 0;
    const wheel: Wheel = { id, name, village, src: b.src, answers, token: this.o.token(), req: b.req, at: now, helped };
    if (b.src === "phone") this.set("phone", String(phone));
    this.shelf.add(wheel); this.take(wheel);
    return { wheel, fresh: true };
  }
  /** A wheel's number in order of arrival; it moves up only if the organiser removes an earlier wheel. */
  place(id: string) { return this.order.findIndex(w => w.id === id) + 1; }
  reply(w: Wheel, view: View): JoinReply { return { id: w.id, token: w.token, place: this.place(w.id), view }; }

  /** A misspelt name, or a village typed in two ways (`from`: every wheel of that village). */
  edit(b: { id?: unknown; from?: unknown; name?: unknown; village?: unknown }) {
    const name = clean(b.name), village = clean(b.village), all = typeof b.from === "string";
    const rows = all ? this.order.filter(w => w.village === b.from) : this.order.filter(w => w.id === String(b.id));
    if (!rows.length) throw new Refuse("not_found", 404);
    if (!fits(village) || !all && !fits(name)) throw new Refuse("bad_name");
    const next = rows.map(w => ({ ...w, name: all ? w.name : name, village }));
    const who = new Set(this.order.filter(w => !rows.includes(w)).map(w => whoKey(w.name, w.village)));
    for (const w of next) { const k = whoKey(w.name, w.village); if (who.has(k)) throw new Refuse("name_used", 409); who.add(k); }
    this.shelf.rename(next);
    const by = new Map(next.map(w => [w.id, w]));
    this.rebuild(this.order.map(w => by.get(w.id) || w));
  }
  remove(id: unknown) {
    if (!this.byId.has(String(id))) throw new Refuse("not_found", 404);
    this.shelf.remove(String(id)); this.rebuild(this.order.filter(w => w.id !== id));
  }
  private rebuild(list: Wheel[]) { this.order = []; this.byId.clear(); this.byReq.clear(); this.byWho.clear(); for (const w of list) this.take(w); this.changed(); }

  setPlaces(raw: unknown) {
    if (!Array.isArray(raw) || raw.length > 200) throw new Refuse("bad");
    const list: string[] = [], seen = new Set<string>();
    for (const x of raw) { const v = clean(x), k = same(v); if (!k || v.length > LIMITS.name || seen.has(k)) continue; seen.add(k); list.push(v); }
    this.set("places", JSON.stringify(list.slice(0, LIMITS.villages)));
  }

  /* ---------- the Sun wheel: a spoke not used before, then a letter that at least one person coloured there ---------- */
  spin(n: unknown) {
    const spins = this.spins, rnd = (m: number) => Math.floor(this.o.random() * m), all = this.order;
    if (this.state !== "closed") throw new Refuse("not_closed", 409);
    if (n !== spins.length) throw new Refuse("already_spun", 409);   // a double tap never costs a spin
    if (spins.length >= LIMITS.spins) throw new Refuse("enough", 409);
    const left = Array.from({ length: N }, (_, q) => q).filter(q => !spins.some(s => s.q === q) && all.some(w => w.answers[q] !== "-"));
    if (!left.length) throw new Refuse("empty", 409);
    const q = left[rnd(left.length)], letters = [...LETTERS].filter(a => all.some(w => w.answers[q] === a)), a = letters[rnd(letters.length)];
    const names = all.filter(w => w.answers[q] === a).map(w => w.name);
    for (let i = names.length - 1; i > 0; i--) { const j = rnd(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
    this.set("spins", JSON.stringify([...spins, { q, a, hits: names.length, names: names.slice(0, 12) }])); this.changed();
  }
  unspin(n: unknown) {
    const spins = this.spins;
    if (this.state !== "closed") throw new Refuse("not_closed", 409);
    if (!spins.length || n !== spins.length) throw new Refuse("already_spun", 409);
    this.set("spins", JSON.stringify(spins.slice(0, -1))); this.changed();
  }

  /* ---------- what is told ---------- */
  ranked() { return this.ranks ??= rank(this.order, this.o.key(), this.spins); }
  private villages() {
    const m = new Map<string, number>(); for (const w of this.order) m.set(w.village, (m.get(w.village) || 0) + 1);
    return [...m].map(([v, n]) => ({ v, n }));
  }
  view(now: number, extra: { lobby?: () => Lobby; stats?: Stats | null } = {}): View {
    const state = this.state, spins = this.spins, v: View = {
      now, start: this.start || null, state, count: this.count, places: this.places,
      villages: this.villages().sort((a, b) => b.n - a.n || (a.v < b.v ? -1 : 1)).slice(0, 7),
      recent: this.order.slice(-6).reverse().map(({ name, src }) => ({ name, src })),
      spins: spins.map((s, i) => i === spins.length - 1 ? s : { q: s.q, a: s.a, hits: s.hits }),
    };
    if (state === "waiting") v.lobby = extra.lobby?.() || null;
    if (state === "open") v.stats = extra.stats || null;
    if (state === "revealed") {
      v.top = this.ranked().slice(0, LIMITS.top).map(({ id, name, village, src, score, rank, built, right, sun, own }) => ({ id, name, village, src, score, rank, built, right, sun, own }));
      v.awards = this.prizes ??= awards(this.ranked());
    }
    return v;
  }
  /** A phone's own wheels, known by id and token. Marks and right answers only after the reveal, and only to somebody
   *  who has a wheel here. No other reply may ever contain the key. */
  mine(b: Partial<MineBody>): MineReply {
    if (!Array.isArray(b.list) || b.list.length > LIMITS.mine) throw new Refuse("bad");
    const shown = this.state === "revealed", by = new Map(shown ? this.ranked().map(e => [e.id, e]) : []), out: MyResult[] = [];
    for (const m of b.list) {
      const w = m && typeof m.id === "string" && typeof m.token === "string" ? this.byId.get(m.id) : undefined;
      if (!w || w.token !== m.token) continue;
      const r = by.get(w.id), base = { id: w.id, name: w.name, place: this.place(w.id) };
      out.push(r ? { ...base, answers: r.answers, score: r.score, rank: r.rank, built: r.built, right: r.right, sun: r.sun, own: r.own } : base);
    }
    const res: MineReply = { mine: out, of: this.count }, key = shown && out.length ? this.o.key() : null;
    return key ? { ...res, key } : res;
  }
  /** For the organiser: everything except the tokens. */
  entries(): DeskEntry[] { return this.ranked().map(({ token: _t, req: _r, ...e }) => e); }
  typed() { return this.villages().sort((a, b) => a.v < b.v ? -1 : 1); }
}
