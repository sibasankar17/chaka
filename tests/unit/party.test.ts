import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { Party, Refuse, type Shelf, type Entry } from "../../engine/party";
import { LIMITS, POINTS } from "../../engine/rules";
import { awards, mark, rank } from "../../engine/score";

const KEY = "ABCDA", T = 1_000_000;
class Memory implements Shelf {
  rows = new Map<string, Entry>(); meta = new Map<string, string>(); writes = 0;
  add(w: Entry) { this.writes++; this.rows.set(w.id, w); }
  rename(l: readonly Entry[]) { this.writes++; for (const w of l) this.rows.set(w.id, w); }
  remove(id: string) { this.writes++; this.rows.delete(id); }
  clear() { this.rows.clear(); for (const k of [...this.meta.keys()]) if (k !== "places" && k !== "passes") this.meta.delete(k); }
  set(k: string, v: string | null) { this.writes++; if (v === null) this.meta.delete(k); else this.meta.set(k, v); }
}
let box: Memory, p: Party, no = 0, key: string | null = KEY, dice = () => 0;
/** Wakes up from what was stored, as the server does after sleeping. */
const wake = (groups = true) => new Party(box, [...box.rows.values()], new Map(box.meta), { choices: [4, 4, 4, 4, 4], groups, places: ["Puri", "Konark"], key: () => key, token: () => "t" + ++no, random: () => dice() });
const req = (n: number) => String(n).padStart(16, "0");
const join = (n: number, answers = "AAAAA", more: object = {}) => p.join({ req: req(n), round: p.round, name: "N" + n, village: "V" + n % 3, answers, helped: 0, ...more }, T + n);
const code = (go: () => unknown) => { try { go(); return "ok"; } catch (e) { if (e instanceof Refuse) return `${e.code} ${e.status}`; throw e; } };
const view = () => p.view(T); const mine = (w: Entry) => p.mine({ list: [{ id: w.id, token: w.token }] });
beforeEach(() => { box = new Memory(); no = 0; key = KEY; dice = () => 0; p = wake(); });

describe("the course of the day", () => {
  it("EVT-1 waiting, open, closed, revealed; each says something else", () => {
    expect(view()).toMatchObject({ state: "waiting", lobby: null }); expect(code(() => join(1))).toBe("not_open 409");
    p.open(); join(1); expect(view()).toHaveProperty("stats"); expect(view()).not.toHaveProperty("lobby");
    p.close(); expect(view()).not.toHaveProperty("stats"); expect(view()).not.toHaveProperty("top"); p.reveal(); expect(view().top).toHaveLength(1);
  });
  it("EVT-2 a countdown only while waiting and before any spin, from 3 seconds to 400 days", () => {
    expect(code(() => p.countdown(T + 2999, T))).toBe("bad_time 400"); expect(code(() => p.countdown(NaN, T))).toBe("bad_time 400"); expect(code(() => p.countdown(T + 400 * 864e5, T))).toBe("bad_time 400");
    expect(code(() => p.countdown(T + 3000, T))).toBe("ok"); expect(view().start).toBe(T + 3000); p.stopCountdown(); expect(view().start).toBeNull();
    p.open(); expect(code(() => p.countdown(T + 5000, T))).toBe("cannot_count 409"); join(1); p.close(); expect(code(() => p.countdown(T + 5000, T))).toBe("cannot_count 409");
  });
  it("EVT-3 at zero it opens by itself, also after sleeping", () => { p.countdown(T + 5000, T); p = wake(); expect(p.due(T + 4999)).toBe(false); expect(p.due(T + 5000)).toBe(true); expect(p.state).toBe("open"); expect(p.due(T + 9000)).toBe(false); });
  it("EVT-4 after a spin or the reveal it cannot open again", () => {
    p.open(); join(1); p.close(); expect(code(() => p.open())).toBe("ok"); p.close(); p.spin(0); expect(code(() => p.open())).toBe("spun 409"); p.unspin(1); expect(code(() => p.open())).toBe("spun 409");
    p.reset(); p.open(); join(2); p.close(); p.reveal(); p.close(); expect(code(() => p.open())).toBe("spun 409");
  });
  it("EVT-5 closed with no wheel left goes back to waiting, but not if somebody had started one", () => {
    p.open(); p.close(); expect(p.over(true)).toBe(false); expect(p.state).toBe("closed"); expect(p.over(false)).toBe(true); expect(p.state).toBe("waiting");
    p.open(); const { entry: wheel } = join(1); p.close(); expect(p.over(false)).toBe(false); p.remove(wheel.id); expect(p.over(false)).toBe(true); p.open(); expect(p.over(false)).toBe(false);
  });
  it("EVT-6 a reset deletes wheels and spins; villages and sign-ins stay", () => {
    p.setPlaces(["X"]); p.set("passes", "[1]"); p.open(); join(1); p.close(); p.spin(0); p.reset();
    for (const q of [p, wake()]) { expect(q.count).toBe(0); expect(q.spins).toEqual([]); expect(q.state).toBe("waiting"); expect(q.places).toEqual(["X"]); expect(q.get("passes")).toBe("[1]"); expect(q.crossed).toBe(false); }
    p.open(); expect(join(9).entry.id).toBe("P0001");
  });
  it("EVT-7 a tie at the top: close, spin once more, reveal again", () => { p.open(); join(1); join(2); p.close(); p.spin(0); p.reveal(); expect(code(() => p.spin(1))).toBe("not_closed 409"); p.close(); p.spin(1); p.reveal(); expect(p.spins).toHaveLength(2); expect(view().top![0].sun).toBeGreaterThan(0); });
  it("EVT-8 a random id for every round, new after each reset", () => { const was = p.round; expect(was).toBeTruthy(); expect(wake().round).toBe(was); expect(view().round).toBe(was); p.reset(); expect(p.round).not.toBe(was); });
});

describe("wheels", () => {
  beforeEach(() => p.open());
  it("JOIN-1 name and village up to 40 characters each, and a letter or - for every question", () => {
    for (const bad of ["", "   ", "x".repeat(41), 7, "."]) { expect(code(() => join(1, "AAAAA", { name: bad }))).toBe("bad_name 400"); expect(code(() => join(1, "AAAAA", { village: bad }))).toBe("bad_name 400"); }
    for (const bad of ["AAAA", "AAAAAA", "AAAAE", "", null]) expect(code(() => join(1, bad as string))).toBe("bad_answers 400");
    expect(code(() => join(1, "AAAAA", { req: "short" }))).toBe("bad 400"); expect(code(() => join(1, "A-B-C", { name: "x".repeat(40) }))).toBe("ok");
    p = wake(false); p.open(); expect(code(() => join(2, "AAAAA", { village: "" }))).toBe("ok");                   // a quiz without villages
  });
  it("JOIN-2 name and village together are unique", () => { join(1, "AAAAA", { name: "Ann", village: "Puri" }); expect(code(() => join(2, "AAAAA", { name: "a n.n", village: "PURI" }))).toBe("name_used 409"); expect(code(() => join(3, "AAAAA", { name: "Ann", village: "Other" }))).toBe("ok"); });
  it("JOIN-3 CMD-4 the same request again gives the same wheel, never a second", () => { const a = join(1), b = join(1, "BBBBB"); expect(b.fresh).toBe(false); expect(b.entry).toBe(a.entry); expect(p.count).toBe(1); p = wake(); expect(join(1).entry.id).toBe(a.entry.id); });
  it("JOIN-4 JOIN-5 numbered P0001 and up; id, token, place and view in the reply", () => {
    join(1); const { entry: wheel } = join(2), r = p.reply(wheel, view()); expect(r).toMatchObject({ id: "P0002", place: 2 }); expect(r.token).toBeTruthy(); expect(r.view.count).toBe(2); expect(r).not.toHaveProperty("guest");
    p.remove("P0001"); expect(p.place("P0002")).toBe(1); expect(join(3).entry.id).toBe("P0003");
  });
  it("JOIN-6 at most 3,000 wheels", () => { expect(LIMITS.entries).toBe(3000); for (let i = 0; i < 3000; i++) join(i); expect(code(() => join(3001))).toBe("full 409"); expect(join(5).fresh).toBe(false); });
  it("a guard may refuse, but never a repeated request", () => { join(1); const guard = () => { throw new Refuse("slow_down", 429); }; expect(code(() => p.join({ req: req(1) }, T, guard))).toBe("ok"); expect(code(() => p.join({ req: req(2) }, T, guard))).toBe("slow_down 429"); });
  it("ORG-7 name and village can be corrected; ORG-6 a village written in two ways on all its wheels", () => {
    join(1, "AAAAA", { name: "A", village: "Puri" }); join(2, "AAAAA", { name: "B", village: "Poori" }); join(3, "AAAAA", { name: "C", village: "Poori" });
    p.edit({ from: "Poori", village: "Puri" }); expect(p.typed()).toEqual([{ v: "Puri", n: 3 }]); expect(code(() => p.edit({ id: "P0001", name: "b", village: "puri" }))).toBe("name_used 409");
    p.edit({ id: "P0001", name: "Anna", village: "Puri" }); expect(wake().entries().find(e => e.id === "P0001")!.name).toBe("Anna"); expect(code(() => p.edit({ id: "x", name: "a", village: "b" }))).toBe("not_found 404"); expect(code(() => p.edit({ id: "P0001", name: "", village: "b" }))).toBe("bad_name 400");
    join(4, "AAAAA", { name: "B", village: "Else" }); expect(code(() => p.edit({ from: "Else", village: "Puri" }))).toBe("name_used 409"); expect(p.typed()).toHaveLength(2);   // all or nothing
    p.remove("P0004"); expect(p.count).toBe(3); expect(code(() => p.remove("P0004"))).toBe("not_found 404");
  });
  it("ORG-6 up to 100 villages, doubles removed", () => { p.setPlaces(["Puri", " puri ", "", 5, "x".repeat(41), ...Array.from({ length: 150 }, (_, i) => "V" + i)]); expect(p.places).toHaveLength(100); expect(p.places[0]).toBe("Puri"); expect(p.places[1]).toBe("V0"); expect(code(() => p.setPlaces("x"))).toBe("bad 400"); });
  it("BRD-1 KON-2 KEY-4 while open: villages and the latest names, and nobody's answers", () => { for (let i = 0; i < 9; i++) join(i); const v = view(); expect(v.recent[0]).toEqual({ name: "N8" }); expect(v.recent).toHaveLength(6); expect(v.villages[0].n).toBe(3); expect(JSON.stringify(v)).not.toContain("AAAAA"); expect(v).not.toHaveProperty("top"); });
});

describe("points", () => {
  const w = (id: string, answers: string, more: object = {}) => ({ id, name: id, village: "V" + id, answers, helped: 0, at: 0, ...more });
  it("one for each spoke, one for each right answer, ten for the Sun, one for every four without help", () => {
    expect(POINTS).toEqual({ sun: 10, ownEvery: 4 }); expect(mark(w("a", "ABDDA"), KEY, [{ q: 0, a: "A", hits: 1 }, { q: 2, a: "A", hits: 1 }])).toEqual({ built: 5, right: 4, sun: 10, own: 1, score: 20 });
    expect(mark(w("a", "AB---", { helped: 2 }), KEY, [])).toEqual({ built: 2, right: 2, sun: 0, own: 0, score: 4 });
  });
  it("PTS-1 worked out each time: correcting the key corrects every score", () => { p.open(); const { entry: wheel } = join(1, "BBBBB"); p.close(); p.reveal(); expect(mine(wheel).mine[0].right).toBe(1); key = "BBBBB"; p = wake(); expect(mine(wheel).mine[0].right).toBe(5); expect([...box.meta.values()].join()).not.toContain("score"); });
  it("PTS-2 equal points share a place", () => { expect(rank([w("a", "A----"), w("b", "ABCDA"), w("c", "----A"), w("d", "-----")], KEY, []).map(e => [e.id, e.rank])).toEqual([["b", 1], ["a", 2], ["c", 2], ["d", 4]]); });
  it("PTS-3 without a key right answers earn nothing", () => { expect(mark(w("a", KEY), null, [])).toMatchObject({ right: 0, built: 5 }); key = null; p.open(); const { entry: wheel } = join(1); p.close(); p.reveal(); expect(mine(wheel)).not.toHaveProperty("key"); });
  it("PTS-4 twin wheels: the most alike from different villages", () => {
    const of = (...l: [string, string, string][]) => awards(rank(l.map(([n, v, a], i) => w(n, a, { village: v, at: i })), KEY, []));
    expect(of(["a", "X", "AAAAA"], ["b", "x.", "AAAAA"], ["c", "Y", "AAABB"], ["d", "Z", "CCCCB"]).twins).toEqual({ same: 3, who: [{ name: "a", village: "X" }, { name: "c", village: "Y" }] });
    expect(of(["a", "X", "AAAAA"], ["b", "Y", "BBBBB"]).twins).toBeNull(); expect(of(["a", "X", "-----"], ["b", "Y", "-----"]).twins).toBeNull();
    const long = "ABCD".repeat(10); expect(awards(rank([w("a", long), w("b", long)], long, [])).twins!.same).toBe(40);
  });
  it("PTS-5 village cup: the best average of a village with at least 3 wheels", () => {
    const l = [["a", "X", "ABCDA"], ["b", "X", "ABCDA"], ["c", "Y", "AB---"], ["d", "Y", "AB---"], ["e", "y ", "ABCDA"]].map(([n, v, a], i) => w(n, a, { village: v, at: i })); expect(awards(rank(l, KEY, [])).cup).toEqual({ village: "Y", n: 3, avg: 6 }); expect(awards(rank(l.slice(0, 4), KEY, [])).cup).toBeNull();
  });
  it("a quiz without villages has no awards", () => { p = wake(false); p.open(); join(1); join(2); p.close(); p.reveal(); expect(view().awards).toEqual({}); });
});

describe("the Sun wheel", () => {
  beforeEach(() => { p.open(); join(1, "AB---"); join(2, "AC---"); join(3, "-----"); p.close(); });
  it("SUN-1 a question not picked before, and an answer somebody chose", () => {
    for (const d of [0, .3, .6, .999]) { dice = () => d; p.spin(0); const s = p.spins[0]; expect(s.q).toBeLessThan(2); expect(s.hits).toBeGreaterThan(0); expect("AB AC".includes(s.a)).toBe(true); p.unspin(1); }
    p.spin(0); p.spin(1); expect(new Set(p.spins.map(s => s.q)).size).toBe(2); expect(code(() => p.spin(2))).toBe("empty 409");
  });
  it("SUN-2 at most 12 spins", () => { expect(LIMITS.spins).toBe(12); const all = Array(20).fill(2), big = new Party(new Memory(), [], new Map(), { choices: all, groups: true, places: [], key: () => null, token: () => "t", random: () => .5 }); big.open(); big.join({ req: req(1), name: "a", village: "b", answers: "A".repeat(20) }, T); big.close(); for (let i = 0; i < 12; i++) big.spin(i); expect(code(() => big.spin(12))).toBe("enough 409"); });
  it("SUN-3 CMD-4 a double tap never spins twice", () => { p.spin(0); expect(code(() => p.spin(0))).toBe("already_spun 409"); expect(code(() => p.spin(undefined))).toBe("already_spun 409"); expect(p.spins).toHaveLength(1); });
  it("SUN-4 the last spin can be taken back while closed", () => { p.spin(0); expect(code(() => p.unspin(0))).toBe("already_spun 409"); p.unspin(1); expect(p.spins).toEqual([]); expect(code(() => p.unspin(0))).toBe("already_spun 409"); p.spin(0); p.reveal(); expect(code(() => p.unspin(1))).toBe("not_closed 409"); });
  it("SUN-5 up to 12 names, for the latest spin only", () => { p.reset(); p.open(); for (let i = 0; i < 20; i++) join(i, "AB---"); p.close(); p.spin(0); expect(view().spins[0].names).toHaveLength(12); expect(view().spins[0].hits).toBe(20); p.spin(1); expect(view().spins[0]).not.toHaveProperty("names"); expect(view().spins[1].names).toHaveLength(12); });
});

describe("4.5 late requests", () => {
  beforeEach(() => { p.open(); join(1, "ABCDA"); join(2, "BBBBB"); join(4, "ABCDA"); });
  it("while open: counts fully", () => { expect(p.isGuest(join(5).entry)).toBe(false); });
  it("LATE-4 after the close, before the first spin: counts fully", () => { p.close(); const { entry: wheel } = join(5, "ABCDA"); expect(p.isGuest(wheel)).toBe(false); p.spin(0); expect(p.ranked()).toHaveLength(4); });
  it("LATE-1 LATE-2 after the first spin: a guest, also when that spin is taken back", () => {
    p.close(); p.spin(0); p.unspin(1); const { entry: wheel } = join(5, "ABCDA"); expect(p.isGuest(wheel)).toBe(true); expect(p.reply(wheel, view())).toMatchObject({ guest: true, place: 4 });
    expect(p.isGuest(p.all[0])).toBe(false); expect(p.crossed).toBe(true); expect(wake().crossed).toBe(true);
  });
  it("a guest has a place in the temple and its own right answers, but no ranking, Sun wheel, twin wheels or cup", () => {
    p.close(); p.spin(0); const g = [10, 11, 12].map(n => join(n, "ABCDA", { village: "Late" }).entry), sun = p.spins[0]; expect(view().count).toBe(6); expect(mine(g[0]).mine[0]).toEqual({ id: "P0004", name: "N10", place: 4, guest: true });
    p.reveal(); const v = view(); expect(v.top!.some(t => t.village === "Late")).toBe(false); expect(JSON.stringify(v.awards)).not.toContain("Late"); expect(p.spins[0]).toEqual(sun);
    const r = mine(g[0]); expect(r.key).toBe(KEY); expect(r.of).toBe(3); expect(r.mine[0]).toMatchObject({ guest: true, right: 5, built: 5, answers: "ABCDA" }); expect(r.mine[0]).not.toHaveProperty("score"); expect(r.mine[0]).not.toHaveProperty("rank");
    expect(p.entries().slice(-3).every(e => e.guest && e.rank === 0 && e.sun === 0)).toBe(true);
  });
  it("after the reveal without any spin: a guest", () => { p.close(); p.reveal(); expect(p.isGuest(join(5).entry)).toBe(true); p.close(); expect(p.isGuest(join(6).entry)).toBe(true); });
  it("after a reset, from an earlier round: old_round", () => { const was = p.round; p.reset(); expect(code(() => join(9, "AAAAA", { round: was }))).toBe("old_round 409"); p.open(); expect(code(() => join(9, "AAAAA", { round: was }))).toBe("old_round 409"); expect(p.count).toBe(0); });
  it("LATE-6 a second time: the same wheel with the same standing", () => { p.close(); const a = join(5); p.spin(0); expect(p.isGuest(join(5).entry)).toBe(false); const g = join(6); expect(p.isGuest(join(6).entry)).toBe(true); expect(join(6).entry).toBe(g.entry); expect(a.entry.id).toBe("P0004"); expect(p.count).toBe(5); });
  it("LATE-7 guests are a list of ids, and stay guests after sleeping; removing one forgets it", () => { p.close(); p.spin(0); const { entry: wheel } = join(5); expect(JSON.parse(box.meta.get("guests")!)).toEqual([wheel.id]); p = wake(); expect(p.isGuest(wheel)).toBe(true); p.remove(wheel.id); expect(JSON.parse(box.meta.get("guests")!)).toEqual([]); });
  it("EVT-8 an organiser's button that belongs to an earlier moment is refused as stale", () => {
    const seen = { round: p.round, state: p.state, spins: 0 }; expect(code(() => p.expect(seen))).toBe("ok"); p.close(); expect(code(() => p.expect(seen))).toBe("stale 409"); expect(code(() => p.expect({ round: p.round }))).toBe("ok");
    p.spin(0); expect(code(() => p.expect({ ...seen, state: "closed" }))).toBe("stale 409"); const r = p.round; p.reset(); expect(code(() => p.expect({ round: r }))).toBe("stale 409"); expect(code(() => p.expect({}))).toBe("stale 409");
  });
});

describe("the right answers", () => {
  it("KEY-2 OWN-1 only from mine, only after the reveal, only for a wheel of one's own", () => {
    p.open(); const { entry: wheel } = join(1, "ABCDB"); const all = () => JSON.stringify([view(), mine(wheel), p.entries(), p.reply(wheel, view())]);
    p.close(); p.spin(0); expect(mine(wheel)).toEqual({ mine: [{ id: "P0001", name: "N1", place: 1 }], of: 1 }); expect(all()).not.toContain(KEY);
    p.reveal(); expect(mine(wheel)).toMatchObject({ key: KEY, mine: [{ right: 4, rank: 1, answers: "ABCDB" }] }); expect(JSON.stringify([view(), p.entries(), p.reply(wheel, view())])).not.toContain(KEY);
    expect(p.mine({ list: [{ id: "P0001", token: "wrong" }, { id: "x", token: "y" }, null as never] })).toEqual({ mine: [], of: 1 }); expect(p.mine({ list: [] })).not.toHaveProperty("key"); expect(code(() => p.mine({ list: Array(61).fill({}) }))).toBe("bad 400"); expect(code(() => p.mine({}))).toBe("bad 400");
    p.close(); expect(mine(wheel)).not.toHaveProperty("key");
  });
  it("the organiser never sees a token", () => { p.open(); const { entry: wheel } = join(1); expect(JSON.stringify(p.entries())).not.toContain(wheel.token); expect(p.entries()[0]).not.toHaveProperty("req"); });
  it("KEY-1 PTS-1 nothing of the key or the points is ever stored", () => { p.open(); join(1, "BBBBB"); p.close(); p.spin(0); p.reveal(); expect(JSON.stringify([...box.meta, ...box.rows])).not.toContain(KEY); });
});

describe("the engine by itself", () => {
  const files = readdirSync("engine").filter(f => f.endsWith(".ts") && !f.endsWith(".d.ts")).map(f => [f, readFileSync("engine/" + f, "utf8")] as const);
  it("ARCH-1 it imports nothing but itself", () => { for (const [f, s] of files) for (const [, from] of s.matchAll(/from "([^"]+)"/g)) expect(from, f).toMatch(/^\.\/[a-z]+$/); });
  it("ARCH-2 no clock, and chance only as a default that can be replaced", () => { for (const [f, s] of files) { const code = s.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ""); expect(code, f).not.toMatch(/Date\.now|new Date\(\)|document|window|fetch\(/); for (const m of code.matchAll(/.{0,20}Math\.random/g)) expect(m[0], f).toContain("Random = "); } });
  it("CF-2 written only when something changes", () => { p.open(); const n = box.writes; p.set("state", "open"); p.stopCountdown(); expect(box.writes).toBe(n); });
});
