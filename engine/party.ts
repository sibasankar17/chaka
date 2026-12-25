// The whole event: who has an entry, what state the quiz is in, the draw, the winners.
// It lives in memory and tells a Shelf what to keep. The server gives it a database, the demo gives it nothing.
import { LETTERS, LIMITS, isPacked, isRunId, type Random } from "./rules";
import { clean, same, whoKey } from "./text";
import { awards, rank } from "./score";
import type { Awards, DeskEntry, JoinBody, JoinReply, Lobby, Marks, MineBody, MineReply, MyResult, Seen, Spin, State, Stats, View } from "./protocol";

export interface Entry { id: string; name: string; village: string; answers: string; token: string; req: string; at: number; helped: number }
export interface Shelf {
  add(w: Entry): void;
  /** All or nothing. */
  rename(list: readonly Entry[]): void;
  remove(id: string): void;
  /** Forget every entry, and every setting that is not in KEPT. */
  clear(): void;
  set(k: string, v: string | null): void;
}
export interface Setup {
  /** How many answers each question has. */
  choices: readonly number[];
  /** Every entry belongs to a village. */
  groups: boolean; places: readonly string[];
  key: () => string | null; token: () => string; random: Random;
}
export class Refuse extends Error { constructor(readonly code: string, readonly status = 400) { super(code); } }

/** Settings that outlive a round: the villages, and all that belongs to signing in. */
export const KEPT: readonly string[] = ["places", "passes", "step", "wrong"];

export class Party {
  private readonly byId = new Map<string, Entry>();
  private readonly byReq = new Map<string, Entry>();
  private readonly byWho = new Map<string, Entry>();
  private order: Entry[] = [];                  // in order of arrival
  private late: Set<string>;                    // entries that came after the line was crossed: guests, not in the contest
  private ranks: (Entry & Marks)[] | null = null; private prizes: Awards | null = null;   // until something changes

  constructor(private readonly shelf: Shelf, entries: readonly Entry[], private readonly meta: Map<string, string>, private readonly o: Setup) {
    this.late = new Set(JSON.parse(this.get("guests") || "[]") as string[]);
    for (const w of entries) this.take(w);
    if (!this.get("round")) this.set("round", o.token());
  }

  /* ---------- settings ---------- */
  get(k: string) { return this.meta.get(k) ?? null; }
  set(k: string, v: string | null) {
    if ((this.meta.get(k) ?? null) === v) return;
    this.shelf.set(k, v); if (v === null) this.meta.delete(k); else this.meta.set(k, v);
  }
  get state() { return (this.get("state") || "waiting") as State; }
  /** Random, new after every reset, so that nothing from an earlier round can slip in. */
  get round() { return this.get("round")!; }
  get start() { return +(this.get("start") || 0); }
  get count() { return this.order.length; }
  /** How many entries have come in this round, also those that were removed since. */
  get arrived() { return +(this.get("phone") || 0); }
  get spins(): Spin[] { return JSON.parse(this.get("spins") || "[]"); }
  /** Something has been revealed: a spin or the results. It stays so until the reset, also if the spin is taken back. */
  get crossed() { return !!this.get("crossed") || this.spins.length > 0 || this.state === "revealed"; }
  get places(): string[] { return JSON.parse(this.get("places") || "null") || [...this.o.places]; }
  get all(): readonly Entry[] { return this.order; }
  isGuest(w: Entry) { return this.late.has(w.id); }

  private take(w: Entry) { this.order.push(w); this.byId.set(w.id, w); this.byReq.set(w.req, w); this.byWho.set(whoKey(w.name, w.village), w); this.changed(); }
  private changed() { this.ranks = this.prizes = null; }
  private contest() { return this.late.size ? this.order.filter(w => !this.late.has(w.id)) : this.order; }
  private fits(name: string, village: string) {
    const ok = (s: string) => !!same(s) && s.length <= LIMITS.name; return ok(name) && (ok(village) || !this.o.groups && !village);
  }

  /* ---------- the course of the day ---------- */
  /** The countdown opens the quiz by itself, whether or not the organiser's phone is on. */
  due(now: number) { if (!this.start || now < this.start) return false; this.set("start", null); this.set("state", "open"); return true; }
  /** Closed or revealed with no entry left means the round is over: back to the start, or every phone waits for a spin that
   *  cannot come. Not if somebody had started an entry: it may still arrive. */
  over(started: boolean) { if (this.count || started || this.state !== "closed" && this.state !== "revealed") return false; this.reset(); return true; }
  /** An organiser's button belongs to what the page showed when it was pressed. */
  expect(seen: Partial<Seen>) {
    if (seen.round !== this.round || seen.state !== undefined && seen.state !== this.state || seen.spins !== undefined && seen.spins !== this.spins.length) throw new Refuse("stale", 409);
  }
  open() {
    if (this.crossed) throw new Refuse("spun", 409);   // nobody joins after seeing a spin or the right answers
    this.set("start", null); this.set("state", "open");
  }
  close() { this.set("start", null); this.set("state", "closed"); }
  reveal() { this.set("start", null); this.set("crossed", "1"); this.set("state", "revealed"); this.changed(); }
  countdown(at: number, now: number) {
    at = Math.round(at);
    if (!(at >= now + 3000 && at < now + 400 * 864e5)) throw new Refuse("bad_time");
    if (this.state !== "waiting" || this.crossed) throw new Refuse("cannot_count", 409);
    this.set("state", "waiting"); this.set("start", String(at));
  }
  stopCountdown() { this.set("start", null); }
  reset() {
    this.shelf.clear();
    for (const k of [...this.meta.keys()]) if (!KEPT.includes(k)) this.meta.delete(k);
    this.order = []; this.late.clear(); this.byId.clear(); this.byReq.clear(); this.byWho.clear(); this.changed();
    this.set("round", this.o.token());
  }

  /* ---------- entries ---------- */
  /** `guard` may refuse; a retry of an entry that is already here never gets that far. After the close entries still come in
   *  fully until the first spin or the reveal, and after that as guests. */
  join(b: Partial<JoinBody>, now: number, guard?: () => void): { entry: Entry; fresh: boolean } {
    if (!isRunId(b.req)) throw new Refuse("bad");
    const old = this.byReq.get(b.req); if (old) return { entry: old, fresh: false };
    guard?.();
    if (b.round !== undefined && b.round !== this.round) throw new Refuse("old_round", 409);
    if (this.state === "waiting") throw new Refuse("not_open", 409);
    const name = clean(b.name), village = clean(b.village), answers = b.answers;
    if (!this.fits(name, village)) throw new Refuse("bad_name");
    if (!isPacked(answers, this.o.choices)) throw new Refuse("bad_answers");
    if (this.count >= LIMITS.entries) throw new Refuse("full", 409);
    if (this.byWho.has(whoKey(name, village))) throw new Refuse("name_used", 409);
    const no = this.arrived + 1, built = answers.replace(/-/g, "").length;
    const entry: Entry = { id: "P" + String(no).padStart(4, "0"), name, village, answers, token: this.o.token(), req: b.req, at: now,
      helped: Number.isInteger(b.helped) ? Math.min(built, Math.max(0, b.helped!)) : 0 };
    this.set("phone", String(no)); this.shelf.add(entry);
    if (this.crossed) { this.late.add(entry.id); this.set("guests", JSON.stringify([...this.late])); }
    this.take(entry);
    return { entry, fresh: true };
  }
  /** An entry's number in order of arrival; it moves up only if the organiser removes an earlier entry. */
  place(id: string) { return this.order.findIndex(w => w.id === id) + 1; }
  reply(w: Entry, view: View): JoinReply { return { id: w.id, token: w.token, place: this.place(w.id), ...(this.isGuest(w) && { guest: true as const }), view }; }

  /** A misspelt name, or a village typed in two ways (`from`: every entry of that village). */
  edit(b: { id?: unknown; from?: unknown; name?: unknown; village?: unknown }) {
    const name = clean(b.name), village = clean(b.village), all = typeof b.from === "string";
    const rows = all ? this.order.filter(w => w.village === b.from) : this.order.filter(w => w.id === String(b.id));
    if (!rows.length) throw new Refuse("not_found", 404);
    if (!this.fits(all ? rows[0].name : name, village)) throw new Refuse("bad_name");
    const next = rows.map(w => ({ ...w, name: all ? w.name : name, village }));
    const who = new Set(this.order.filter(w => !rows.includes(w)).map(w => whoKey(w.name, w.village)));
    for (const w of next) { const k = whoKey(w.name, w.village); if (who.has(k)) throw new Refuse("name_used", 409); who.add(k); }
    this.shelf.rename(next);
    const by = new Map(next.map(w => [w.id, w]));
    this.rebuild(this.order.map(w => by.get(w.id) || w));
  }
  remove(id: unknown) {
    if (!this.byId.has(String(id))) throw new Refuse("not_found", 404);
    if (this.late.delete(String(id))) this.set("guests", JSON.stringify([...this.late]));
    this.shelf.remove(String(id)); this.rebuild(this.order.filter(w => w.id !== id));
  }
  private rebuild(list: Entry[]) { this.order = []; this.byId.clear(); this.byReq.clear(); this.byWho.clear(); for (const w of list) this.take(w); this.changed(); }

  setPlaces(raw: unknown) {
    if (!Array.isArray(raw) || raw.length > 2 * LIMITS.groups) throw new Refuse("bad");
    const list: string[] = [], seen = new Set<string>();
    for (const x of raw) { const v = clean(x), k = same(v); if (!k || v.length > LIMITS.name || seen.has(k)) continue; seen.add(k); list.push(v); }
    this.set("places", JSON.stringify(list.slice(0, LIMITS.groups)));
  }

  /* ---------- the draw: a question not drawn before, then an answer that at least one person chose ---------- */
  spin(n: unknown) {
    const spins = this.spins, rnd = (m: number) => Math.floor(this.o.random() * m), all = this.contest();
    if (this.state !== "closed") throw new Refuse("not_closed", 409);
    if (n !== spins.length) throw new Refuse("already_spun", 409);   // a double tap never costs a spin
    if (spins.length >= LIMITS.spins) throw new Refuse("enough", 409);
    const left = [...this.o.choices.keys()].filter(q => !spins.some(s => s.q === q) && all.some(w => w.answers[q] !== "-"));
    if (!left.length) throw new Refuse("empty", 409);
    const q = left[rnd(left.length)], letters = [...LETTERS].filter(a => all.some(w => w.answers[q] === a)), a = letters[rnd(letters.length)];
    const names = all.filter(w => w.answers[q] === a).map(w => w.name);
    for (let i = names.length - 1; i > 0; i--) { const j = rnd(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
    this.set("crossed", "1");
    this.set("spins", JSON.stringify([...spins, { q, a, hits: names.length, names: names.slice(0, 12) }])); this.changed();
  }
  unspin(n: unknown) {
    const spins = this.spins;
    if (this.state !== "closed") throw new Refuse("not_closed", 409);
    if (!spins.length || n !== spins.length) throw new Refuse("already_spun", 409);
    this.set("spins", JSON.stringify(spins.slice(0, -1))); this.changed();
  }

  /* ---------- what is told ---------- */
  ranked() { return this.ranks ??= rank(this.contest(), this.o.key(), this.spins); }
  private villages() {
    const m = new Map<string, number>(); for (const w of this.order) if (w.village) m.set(w.village, (m.get(w.village) || 0) + 1);
    return [...m].map(([v, n]) => ({ v, n }));
  }
  view(now: number, extra: { lobby?: () => Lobby; stats?: Stats | null } = {}): View {
    const state = this.state, spins = this.spins, v: View = {
      now, round: this.round, start: this.start || null, state, count: this.count, places: this.places,
      villages: this.villages().sort((a, b) => b.n - a.n || (a.v < b.v ? -1 : 1)).slice(0, 7),
      recent: this.order.slice(-6).reverse().map(({ name }) => ({ name })),
      spins: spins.map((s, i) => i === spins.length - 1 ? s : { q: s.q, a: s.a, hits: s.hits }),
    };
    if (state === "waiting") v.lobby = extra.lobby?.() || null;
    if (state === "open") v.stats = extra.stats || null;
    if (state === "revealed") {
      v.top = this.ranked().slice(0, LIMITS.top).map(({ id, name, village, score, rank, built, right, sun, own }) => ({ id, name, village, score, rank, built, right, sun, own }));
      v.awards = this.prizes ??= this.o.groups ? awards(this.ranked()) : {};
    }
    return v;
  }
  /** A phone's own entries, known by id and token. Marks and right answers only after the reveal, and only to somebody
   *  who has an entry here. No other reply may ever contain the key. */
  mine(b: Partial<MineBody>): MineReply {
    if (!Array.isArray(b.list) || b.list.length > LIMITS.mine) throw new Refuse("bad");
    const shown = this.state === "revealed", by = new Map(shown ? this.ranked().map(e => [e.id, e]) : []), out: MyResult[] = [];
    const key = shown ? this.o.key() : null;
    for (const m of b.list) {
      const w = m && typeof m.id === "string" && typeof m.token === "string" ? this.byId.get(m.id) : undefined;
      if (!w || w.token !== m.token) continue;
      const base: MyResult = { id: w.id, name: w.name, place: this.place(w.id) }, r = by.get(w.id);
      if (this.isGuest(w)) { base.guest = true; if (shown) { const g = rank([w], key, [])[0]; out.push({ ...base, answers: w.answers, built: g.built, right: g.right }); continue; } }
      out.push(r ? { ...base, answers: r.answers, score: r.score, rank: r.rank, built: r.built, right: r.right, sun: r.sun, own: r.own } : base);
    }
    const res: MineReply = { mine: out, of: this.contest().length };
    return key && out.length ? { ...res, key } : res;
  }
  /** For the organiser: everything except the tokens. Guests stand at the end. */
  entries(): DeskEntry[] {
    const guests = this.order.filter(w => this.isGuest(w));
    return [...this.ranked(), ...rank(guests, this.o.key(), []).map(g => ({ ...g, rank: 0, sun: 0, guest: true as const }))].map(({ token: _t, req: _r, ...e }) => e);
  }
  typed() { return this.villages().sort((a, b) => a.v < b.v ? -1 : 1); }
}
