// The server as it really runs, over the socket and by plain requests. Rules by their number in the spec.
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { Box, ORIGIN, http, secrets, wait } from "./box";
import { Organiser, Phone, Post, freshCode, hangUp, heard, own, post, wheel, word, type Line } from "./phone";
import { newSecret } from "../../tools/totp";
import { DOOR, PLAYER, STEERING, CARE } from "../../engine/protocol";

const { totp, key } = secrets(), box = new Box(), AAA = "A".repeat(24), has = (o: unknown, secret: string) => JSON.stringify(o).includes(secret);   // never shows the secret itself
const organiser = async (line: Line = new Post()) => { const o = new Organiser(line, totp); await o.do("desk"); return o; };
const ways: [string, () => Promise<Line>][] = [["socket", () => Phone.call()], ["POST", async () => new Post()]];
/** The object goes to sleep by itself after ten seconds without a message; its sockets stay open. */
const sleep = () => wait(12500);
const files = (dir: string): string[] => readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name.endsWith(".sqlite") && f.name.length > 60).map(f => join(f.parentPath, f.name));
/** The database itself; only while the server is stopped. */
const database = <T>(go: (db: DatabaseSync) => T): T => { const [f] = files(box.state); const db = new DatabaseSync(f); try { return go(db); } finally { db.close(); } };

beforeAll(() => box.start());
afterEach(() => { hangUp(); });
afterAll(() => {
  const log = box.log(); box.end();
  expect(heard.length).toBeGreaterThan(1000); expect(heard.some(t => t.includes(totp))).toBe(false); expect(log.includes(totp) || log.includes(key)).toBe(false);
});

describe.each(ways)("every command over %s", (way, call) => {
  it("a whole event: ORG-1 ORG-4 ORG-5 ORG-6 ORG-7 EVT-1 EVT-4 EVT-7 KEY-2 CMD-4", async () => {
    const used = new Set<string>(), line = await call(), ask = (what: string, d?: unknown) => { used.add(what); return line.ask(what, d); };
    const o = new Organiser({ way, view: line.view, ask, close() {} }, totp), screen = await Phone.call();
    await o.do("login"); expect(o.pass).toMatch(/^s:[0-9a-f]{64}$/); await o.fresh();
    expect(o.desk).toMatchObject({ state: "waiting", key: true, count: 0, entries: [], spins: [] }); expect(o.desk.screens).toBeGreaterThan(0);
    // places, note
    await o.do("places", { list: [" North ", "South", "south", "", "North."] }); expect(o.desk.places).toEqual(["North", "South"]); await screen.until(() => screen.view.places.length === 2);
    await o.do("note", { text: " Food  is ready " }); await screen.until(() => screen.notes.length); expect(screen.notes).toEqual(["Food is ready"]);
    // countdown and stop
    const at = Date.now() + 60000; await o.do("countdown", { at }); await screen.until(() => screen.view.start === at); await o.do("stop_countdown"); await screen.until(() => screen.view.start === null);
    // lamp: it burns only on an open screen
    if (line instanceof Phone) { used.add("lamp"); line.tell("lamp", { name: "Lamp", village: "North" }); await screen.until(() => screen.view.lobby?.names.includes("Lamp")); line.tell("lamp", {}); await screen.until(() => !screen.view.lobby?.n); }
    else { expect(word(await ask("lamp", { name: "Lamp", village: "North" }))).toBe("ok"); expect(line.view.lobby?.n).toBe(0); }
    await o.do("open"); await screen.until(() => screen.view.state === "open");
    // firsts
    const round = o.desk.round, first = { round, run: crypto.randomUUID(), firsts: "B" + "-".repeat(23) };
    if (line instanceof Phone) { used.add("firsts"); line.tell("firsts", first); } else expect(word(await ask("firsts", first))).toBe("ok");
    await screen.until(() => screen.view.stats); expect(screen.view.stats!.c[0]).toEqual([0, 1, 0, 0]); expect(screen.view.stats!.c[1]).toEqual([0, 0, 0, 0]);
    // join and mine
    const w = wheel(round, AAA, { name: "Asha", village: "North" }), a = await ask("join", w); expect(a.ok).toMatchObject({ id: "P0001", place: 1, view: { count: 1, state: "open", recent: [{ name: "Asha" }] } }); expect(a.ok.token).toMatch(/^[0-9a-f]{32}$/);
    await screen.until(() => screen.joined.length); expect(screen.joined).toEqual([{ id: "P0001", name: "Asha" }]);
    const b = await ask("join", wheel(round, AAA, { name: "Bina", village: "Suoth" })), c = await ask("join", wheel(round, "B".repeat(24), { name: "Chitra", village: "South" })); expect(c.ok.place).toBe(3);
    expect((await ask("mine", own(a.ok))).ok).toEqual({ mine: [{ id: "P0001", name: "Asha", place: 1 }], of: 3 });
    // edit and remove
    await o.do("desk"); await o.do("edit", { id: b.ok.id, name: "Bina Das", village: "Suoth" }); await o.do("edit", { from: "Suoth", village: "South" });
    expect(o.desk.entries.map(e => [e.id, e.name, e.village]).sort()).toEqual([["P0001", "Asha", "North"], ["P0002", "Bina Das", "South"], ["P0003", "Chitra", "South"]]); expect(o.desk.typed).toEqual([{ v: "North", n: 1 }, { v: "South", n: 2 }]);
    expect(has(o.desk, a.ok.token)).toBe(false);
    await o.do("remove", { id: c.ok.id }); expect(o.desk.count).toBe(2); await screen.until(() => screen.view.count === 2);
    // close, spin, take back, spin, reveal; a tie: close, spin, reveal
    await o.do("close"); await o.spin(); await screen.until(() => screen.view.spins.length === 1); expect(screen.view.spins[0]).toMatchObject({ a: "A", hits: 2 }); expect([...screen.view.spins[0].names!].sort()).toEqual(["Asha", "Bina Das"]);
    await o.do("unspin", { n: 1 }); await screen.until(() => !screen.view.spins.length); await o.spin(); await o.do("reveal"); await screen.until(() => screen.view.top);
    expect(screen.view.top!.map(t => t.rank)).toEqual([1, 1]); await o.do("close"); await screen.until(() => !screen.view.top); await o.spin(); expect(new Set(o.desk.spins.map(s => s.q)).size).toBe(2); await o.do("reveal");
    const right = [...key].filter(k => k === "A").length, m = (await ask("mine", own(a.ok))).ok; expect(m.key === key).toBe(true);
    expect(m.mine[0]).toMatchObject({ answers: AAA, built: 24, right, sun: 20, own: 6, score: 50 + right, rank: 1 });
    expect(word(await o.say("open"))).toBe("spun 409");
    await o.do("reset", { confirm: "DELETE ALL" }); await screen.until(() => screen.view.state === "waiting" && !screen.view.count); expect(o.desk).toMatchObject({ places: ["North", "South"], entries: [], spins: [] }); expect(o.desk.round).not.toBe(round);
    expect((await ask("mine", own(a.ok))).ok).toEqual({ mine: [], of: 0 });
    const pass = o.pass; expect((await o.say("logout")).ok).toEqual({ bye: true }); expect(word(await line.ask("desk", { pass }))).toBe("signed_out 401");
    expect([...used].sort()).toEqual([...PLAYER, ...DOOR, ...STEERING, ...CARE].sort());
  });

  it("every refusal of 7.2 that a command can get, and nothing changes: CMD-7 JOIN-1 JOIN-2 EVT-2 SUN-2 SUN-3", async () => {
    const line = await call(), o = await organiser(line), no = async (what: string, d?: object) => word(await o.say(what, d)), W = (more: object) => line.ask("join", wheel(o.desk.round, AAA, more)).then(word); await o.fresh();
    expect(word(await line.ask("fly", {}))).toBe("bad 400"); expect(word(await line.ask("constructor"))).toBe("bad 400"); expect(word(await line.ask("mine", { list: "x" }))).toBe("bad 400"); expect(word(await line.ask("mine", { list: Array(61).fill({}) }))).toBe("bad 400");
    expect(word(await line.ask("desk", { pass: "nonsense" }))).toBe("wrong_pin 401"); expect(word(await line.ask("desk"))).toBe("wrong_pin 401"); expect(word(await line.ask("open", { pass: "s:" + "0".repeat(64), seen: o.seen }))).toBe("signed_out 401");
    expect(await W({})).toBe("not_open 409"); expect(await no("spin", { n: 0 })).toBe("not_closed 409"); expect(await no("unspin", { n: 0 })).toBe("not_closed 409");
    for (const at of [Date.now() + 2500, Date.now() - 1, Date.now() + 401 * 864e5, "soon", undefined]) expect(await no("countdown", { at })).toBe("bad_time 400");
    for (const text of ["", "  ", "x".repeat(91), 5]) expect(await no("note", { text })).toBe("bad_text 400"); expect(await no("places", { list: "x" })).toBe("bad 400"); expect(await no("places", { list: Array(201).fill("x") })).toBe("bad 400");
    expect(await no("edit", { id: "P9999", name: "a", village: "b" })).toBe("not_found 404"); expect(await no("remove", { id: "P9999" })).toBe("not_found 404"); expect(await no("reset")).toBe("confirm 400"); expect(await no("reset", { confirm: "yes" })).toBe("confirm 400");
    await o.do("open"); expect(await no("countdown", { at: Date.now() + 9000 })).toBe("cannot_count 409");
    for (const bad of [{ req: "short" }, { req: undefined }, { req: "Z".repeat(20) }]) expect(await W(bad)).toBe("bad 400");
    for (const bad of [{ name: "" }, { name: " . " }, { village: "" }, { name: "x".repeat(41) }, { village: "x".repeat(41) }, { name: 7 }]) expect(await W(bad)).toBe("bad_name 400");
    for (const answers of ["A".repeat(23), "A".repeat(25), "E".repeat(24), "a".repeat(24), undefined]) expect(await W({ answers })).toBe("bad_answers 400");
    expect(await W({ round: "0".repeat(32) })).toBe("old_round 409"); expect(o.desk.count).toBe(0);
    expect(await W({ name: "ଆଶା ଦାସ", village: "Puri", answers: "-".repeat(24) })).toBe("ok"); expect(await W({ name: " ଆଶା\u200dଦାସ. ", village: "PU RI" })).toBe("name_used 409"); expect(await W({ name: "x".repeat(40), village: "ଆଶା ଦାସ", answers: "-".repeat(24) })).toBe("ok");
    await o.do("desk"); expect(await no("edit", { id: "P0002", name: "ଆଶାଦାସ", village: "puri" })).toBe("name_used 409"); expect(await no("edit", { id: "P0002", name: "", village: "puri" })).toBe("bad_name 400");
    await o.do("close"); expect(await no("spin", { n: 0 })).toBe("empty 409"); expect(await no("unspin", { n: 0 })).toBe("already_spun 409"); expect(await no("countdown", { at: Date.now() + 9000 })).toBe("cannot_count 409");
    await o.do("open"); expect(await W({})).toBe("ok"); await o.do("desk"); await o.do("close");
    expect(await no("spin", { n: 1 })).toBe("already_spun 409"); for (let i = 0; i < 12; i++) await o.spin(); expect(await no("spin", { n: 12 })).toBe("enough 409"); expect(await no("open")).toBe("spun 409");
    await o.do("desk"); expect(o.desk).toMatchObject({ count: 3, state: "closed" });
  });

  it("LATE stale: a button that belongs to an earlier moment is refused, EVT-8", async () => {
    const line = await call(), o = await organiser(line), other = await organiser(new Post("10.0.0.3")); await o.fresh(true);
    await line.ask("join", wheel(o.desk.round)); await other.do("desk"); const old = o.seen;
    await other.do("close"); for (const what of STEERING) expect(word(await o.say(what, { n: 0, at: Date.now() + 9000, confirm: "DELETE ALL" }, old)), what).toBe("stale 409");
    await o.do("desk"); const before = o.seen; await other.spin(); expect(word(await o.say("spin", { n: 0 }, before))).toBe("stale 409"); expect(word(await o.say("reveal", {}, before))).toBe("stale 409");
    // the careful ones only mind the round
    expect(word(await o.say("places", { list: ["Puri"] }, { round: before.round }))).toBe("ok"); await other.fresh();
    for (const what of [...STEERING, ...CARE]) expect(word(await o.say(what, { text: "x", list: [], confirm: "DELETE ALL" }, before)), what).toBe("stale 409");
    for (const what of [...STEERING, ...CARE]) expect(word(await o.say(what, {}, {})), what).toBe("stale 409"); await other.do("desk"); expect(other.desk).toMatchObject({ state: "waiting", places: ["Puri"] });
  });
});

describe("the one address", () => {
  it("only from an allowed page, with the right method and size; everything else is refused in front: 7.1", async () => {
    const go = async (method: string, path: string, body?: string, headers: Record<string, string> = { origin: ORIGIN }) => { const r = await http(method, path, body, headers); return `${r.status} ${r.text.startsWith("{") ? JSON.parse(r.text).error : ""}`.trim(); };
    for (const origin of ["https://example.com", "", ORIGIN + ".example.com"]) expect(await go("POST", "/api", "[]", { origin })).toBe("403 origin"); expect(await go("POST", "/api", "[]", {})).toBe("403 origin");
    expect(await go("GET", "/api")).toBe("404 not_found"); expect(await go("PUT", "/api", "[]")).toBe("404 not_found"); expect(await go("POST", "/api/other", "{}")).toBe("404 not_found"); expect(await go("GET", "/")).toBe("200");
    expect(await go("POST", "/api", "x")).toBe("400 bad"); expect(await go("POST", "/api", "{}")).toBe("400 bad"); expect(await go("POST", "/api", "null")).toBe("400 bad");
    expect(await go("POST", "/api", JSON.stringify("x".repeat(7000)))).toBe("413 too_big"); expect(await go("POST", "/api", JSON.stringify("x".repeat(20001)))).toBe("413 too_big");
    expect(await go("POST", "/api", JSON.stringify("x".repeat(20001)), { origin: ORIGIN, "transfer-encoding": "chunked" })).toBe("413 too_big"); expect(await go("POST", "/api", "[]", { origin: ORIGIN, "transfer-encoding": "chunked" })).toBe("200");
    const r = await http("OPTIONS", "/api", undefined, { origin: ORIGIN }); expect(r.status).toBe(204); expect(r.headers["access-control-allow-origin"]).toBe(ORIGIN); expect(r.headers["access-control-allow-headers"]).toContain("authorization");
  });
  it("a list is carried out in order, one refusal does not hold up the rest: CMD-3 CMD-7", async () => {
    const o = await organiser(); await o.fresh(true); const { round } = o.desk, p = await Phone.call(), w = wheel(round), id = crypto.randomUUID();
    const list = (n: number) => [{ id: n + 1, do: "join", data: w }, { id: n + 2, do: "nonsense" }, null, { id: n + 3, do: "firsts", data: { round, run: id, firsts: AAA } }, { id: n + 4, do: "mine", data: { list: [] } }, 5];
    const { body } = await post(list(0)); expect(body.map((r: any) => r.view ? r.view.count : [r.re, r.error ?? "ok"])).toEqual([1, [1, "ok"], [2, "bad"], [0, "bad"], [3, "ok"], [4, "ok"], [0, "bad"]]);
    p.got.length = 0; p.raw(JSON.stringify(list(10))); await p.until(() => p.got.filter(r => "re" in r).length === 5); expect(p.got.filter(r => "re" in r).map(r => [r.re, r.error ?? "ok"])).toEqual([[11, "ok"], [12, "bad"], [0, "bad"], [14, "ok"], [0, "bad"]]);
    // a hundred at once arrive in the order in which they were sent
    p.got.length = 0; for (let i = 0; i < 100; i++) p.tell("join", wheel(round)); await p.until(() => p.got.filter(r => "re" in r).length === 100);
    const r = p.got.filter(x => "re" in x); expect(r.map(x => x.ok.place)).toEqual(r.map((_, i) => i + 2)); expect(r.map(x => x.re)).toEqual([...r.map(x => x.re)].sort((a, b) => a - b));
    expect((await post(Array(21).fill({ id: 1, do: "mine", data: { list: [] } }))).body).toEqual({ error: "bad" });
    p.got.length = 0; p.raw(JSON.stringify([{ id: 900, do: "note", data: { text: "x".repeat(7000) } }])); await p.until(() => p.got.length); expect(p.got).toEqual([{ re: 900, error: "too_big", status: 413 }]);
    for (const s of ["{", "5", "null", "\"x\""]) p.raw(s); p.got.length = 0; expect(word(await p.ask("mine", { list: [] }))).toBe("ok");
  });
  it("only what changed is sent; the organiser hears only after a valid pass: CF-4 ORG-9", async () => {
    const page = await Phone.call("/api?desk", "10.0.0.4"), p = await Phone.call(), o = await organiser(); await o.fresh(true); await wait(5000); expect(page.got).toEqual([]);
    await p.until(() => p.view.state === "open"); p.got.length = p.joined.length = 0; await post([{ id: 1, do: "join", data: wheel(o.desk.round, AAA, { name: "Dolly" }) }]); await p.until(() => p.joined.length);
    expect(p.got).toHaveLength(1); expect(Object.keys(p.got[0].patch).sort()).toEqual(["count", "now", "recent", "villages"]);
    // thirty wheels in the same moment are told of together, the last twelve by name: a thousand phones could not take one message for each
    p.got.length = p.joined.length = 0; await Promise.all(Array.from({ length: 30 }, () => post([{ id: 1, do: "join", data: wheel(o.desk.round) }]))); await p.until(() => p.view.count === 31); expect(p.got.length).toBeLessThanOrEqual(3); expect(p.joined.length).toBeGreaterThanOrEqual(12); expect(new Set(p.joined.map(j => j.id)).size).toBe(p.joined.length);
    const s = new Organiser(page, totp); await s.do("login"); page.got.length = 0; await post([{ id: 1, do: "join", data: wheel(o.desk.round) }]); await page.until(() => page.desk?.count === 32, 5000);
    for (let i = 0; i < 5; i++) await post([{ id: 1, do: "join", data: wheel(o.desk.round) }]); await page.until(() => page.desk?.count === 37, 6000); expect(page.got.length).toBeLessThanOrEqual(3);
    await s.do("logout"); page.got.length = 0; await post([{ id: 1, do: "join", data: wheel(o.desk.round) }]); await wait(5000); expect(page.got).toEqual([]);
  });
});

describe("wheels", () => {
  it("a repeated command does no harm, over whichever way: JOIN-3 CMD-4", async () => {
    const o = await organiser(); await o.fresh(true); const p = await Phone.call(), w = wheel(o.desk.round), a = await p.ask("join", w), b = await p.ask("join", w), c = (await post([{ id: 1, do: "join", data: w }])).body[1];
    expect([b.ok.id, b.ok.token, c.ok.id, c.ok.token]).toEqual([a.ok.id, a.ok.token, a.ok.id, a.ok.token]); expect((await p.ask("join", { ...w, name: "Somebody else" })).ok.id).toBe(a.ok.id); await o.do("desk"); expect(o.desk.count).toBe(1); expect(p.joined).toHaveLength(1);
    // ten times in the same moment
    const x = wheel(o.desk.round), all = await Promise.all(Array.from({ length: 10 }, () => post([{ id: 1, do: "join", data: x }]))); expect(new Set(all.map(r => r.body[1].ok.id)).size).toBe(1); await o.do("desk"); expect(o.desk.count).toBe(2);
    // two people with one name in the same moment: one gets it
    const two = await Promise.all([1, 2].map(() => post([{ id: 1, do: "join", data: wheel(o.desk.round, AAA, { name: "Twin", village: "Puri" }) }]))); expect(two.map(r => word(r.body[1])).sort()).toEqual(["name_used 409", "ok"]);
    // the same wheel with a corrected name
    const y = wheel(o.desk.round, AAA, { name: "twin", village: "puri" }); expect(word(await p.ask("join", y))).toBe("name_used 409"); expect(word(await p.ask("join", { ...y, name: "Twin two" }))).toBe("ok");
    // a double tap on the Sun wheel
    await o.do("desk"); await o.do("close"); const seen = o.seen, tap = () => o.line.ask("spin", { pass: o.pass, seen, n: 0 }), taps = await Promise.all([tap(), tap(), tap()]); expect(taps.map(word).sort()).toEqual(["ok", "stale 409", "stale 409"]); await o.do("desk"); expect(o.desk.spins).toHaveLength(1);
  });
  it("the reply was lost: the phone asks again and learns what became of its wheel, LATE-6", async () => {
    const o = await organiser(); await o.fresh(true); const w = wheel(o.desk.round), p = await Phone.call();
    p.tell("join", w); p.close();                                    // gone before the reply
    for (let i = 0; i < 50 && !o.desk.count; i++) { await wait(100); await o.do("desk"); } expect(o.desk.count).toBe(1);
    await o.do("close"); await o.spin();                            // meanwhile the line was crossed: it still counts fully
    const again = await (await Phone.call()).ask("join", w); expect(again.ok).toMatchObject({ id: "P0001", place: 1 }); expect(again.ok.guest).toBeUndefined(); await o.do("desk"); expect(o.desk.count).toBe(1);
    // the same after the power has gone just behind the reply
    await o.fresh(true); const x = wheel(o.desk.round), r = await post([{ id: 1, do: "join", data: x }]); await box.restart(true); const back = await post([{ id: 1, do: "join", data: x }]); expect(back.body[1].ok.id).toBe(r.body[1].ok.id); expect(back.body[1].ok.token === r.body[1].ok.token).toBe(true); expect(back.body[0].view.count).toBe(1);
  });
  it("late wheels, line by line of 4.5; a wheel and a spin never overlap: LATE-1 LATE-2 LATE-4 LATE-7", async () => {
    const o = await organiser(), join1 = async (more = {}, answers = AAA) => (await post([{ id: 1, do: "join", data: wheel(o.desk.round, answers, more) }])).body[1]; await o.fresh(true);
    const a = await join1({ village: "North" }); await o.do("desk"); await o.do("close"); const b = await join1({ village: "South" }); expect(b.ok.guest).toBeUndefined(); await o.do("desk"); await o.spin(); expect(o.desk.spins[0].hits).toBe(2);
    const late = wheel(o.desk.round, "B".repeat(24), { village: "West", name: "Late" }), g = (await post([{ id: 1, do: "join", data: late }])).body[1]; expect(g.ok).toMatchObject({ guest: true, place: 3 }); await o.do("desk"); await o.do("unspin", { n: 1 });
    expect((await join1({ name: "Later" })).ok.guest).toBe(true); expect((await post([{ id: 1, do: "join", data: late }])).body[1].ok).toMatchObject({ id: g.ok.id, guest: true }); await o.do("desk");
    for (let i = 0; i < 5; i++) { await o.spin(); expect(o.desk.spins.at(-1)).toMatchObject({ a: "A", hits: 2 }); } await o.do("reveal"); expect(o.desk.top!.map(t => t.id).sort()).toEqual([a.ok.id, b.ok.id]); expect(o.desk.awards!.twins!.same).toBe(24);
    expect(o.desk.entries.filter(e => e.guest).map(e => [e.id, e.rank, e.sun])).toEqual([[g.ok.id, 0, 0], ["P0004", 0, 0]]); const m = (await post([{ id: 1, do: "mine", data: own(g.ok) }])).body[1].ok; expect(m.key === key).toBe(true); expect(m).toMatchObject({ of: 2, mine: [{ guest: true, answers: "B".repeat(24), built: 24, right: [...key].filter(k => k === "B").length }] }); expect(m.mine[0].score).toBeUndefined();
    expect((await join1({ name: "After" })).ok.guest).toBe(true);
    // many wheels and one spin in the same moment: whoever is a guest arrived after the spin and is not in it
    await o.fresh(true); await join1(); await o.do("desk"); await o.do("close"); const many = Array.from({ length: 40 }, () => join1()); const spin = o.spin(); const all = await Promise.all([...many, ...Array.from({ length: 40 }, () => join1())]); await spin;
    await o.do("desk"); expect(o.desk.spins[0].hits).toBe(1 + all.filter(r => !r.ok.guest).length); expect(all.some(r => r.ok.guest)).toBe(true);
  });
  it("an earlier round never slips in, and its phones are told: old_round, LATE and mine", async () => {
    const o = await organiser(); await o.fresh(true); const round = o.desk.round, p = await Phone.call(), a = await p.ask("join", wheel(round)); await o.fresh(true); expect(o.desk.round).not.toBe(round);
    expect(word(await p.ask("join", wheel(round)))).toBe("old_round 409"); expect((await p.ask("mine", own(a.ok))).ok).toEqual({ mine: [], of: 0 }); p.tell("firsts", { round, run: crypto.randomUUID(), firsts: AAA }); await wait(3200); expect(p.view.stats).toBeFalsy(); expect(p.view.round).toBe(o.desk.round);
  });
  it("closed with no wheel left goes back to waiting; not if somebody had started: EVT-5 ORG-10", async () => {
    const o = await organiser(), p = await Phone.call(); await o.fresh(true); const { round } = o.desk; await o.do("close"); expect(o.desk.state).toBe("waiting"); expect(o.desk.round).not.toBe(round);
    await o.do("open"); for (let i = 0; i < 3; i++) p.tell("firsts", { round: o.desk.round, run: crypto.randomUUID(), firsts: AAA }); await p.until(() => p.view.stats); const a = await p.ask("join", wheel(o.desk.round)); await o.do("desk"); expect(o.desk.started).toBe(2);
    await o.do("close"); await o.do("remove", { id: a.ok.id }); expect(o.desk).toMatchObject({ state: "closed", count: 0, started: 2 }); expect(word(await p.ask("join", wheel(o.desk.round)))).toBe("ok");
  });
});

describe("the key", () => {
  it("before the reveal nobody gets it, whatever they send: KEY-2 KEY-4", async () => {
    const o = await organiser(), page = await Phone.call("/api?desk"), p = await Phone.call(), old = await Phone.call("/api/live"); await new Organiser(page, totp).do("login"); await o.fresh(true); const from = heard.length;
    const a = await p.ask("join", wheel(o.desk.round, AAA)), look = async () => { const r = [await p.ask("mine", own(a.ok)), (await post([{ id: 1, do: "mine", data: own(a.ok) }])).body[1], { ok: (await post(own(a.ok), undefined, "/api/mine")).body }]; for (const x of r) { expect(Object.keys(x.ok).sort()).toEqual(["mine", "of"]); expect(Object.keys(x.ok.mine[0]).sort()).toEqual(["id", "name", "place"]); } };
    await look(); await o.do("desk"); await o.do("close"); await look(); await o.spin(); await look(); await wait(4500); await o.do("reveal"); await p.until(() => p.view.top); await old.until(() => old.view.top); await wait(4500);
    expect(heard.slice(from).some(t => t.includes(key))).toBe(false); expect(old.got.length).toBeGreaterThan(3);
    // after the reveal: only with the token of a wheel that is here
    for (const list of [[], [{ id: a.ok.id, token: "0".repeat(32) }], [{ id: a.ok.id }], [null, 5]]) { const r = (await p.ask("mine", { list })).ok; expect(r.mine).toEqual([]); expect("key" in r).toBe(false); }
    expect((await p.ask("mine", own(a.ok))).ok.key === key).toBe(true); await o.do("close"); await look();          // closed again for a tie: hidden again
  });
  it("without a key, or with one of the wrong length, everything works and right answers earn nothing: PTS-3", async () => {
    const made = newSecret(); for (const more of [{}, { ANSWER_KEY: "ABC" }] as Record<string, string>[]) {
      await box.restart(false, { ADMIN_TOTP: made, ...more }); const o = new Organiser(new Post(), made); await o.fresh(true); expect(o.desk.key).toBe(false); const p = await Phone.call(), a = await p.ask("join", wheel(o.desk.round)); await o.do("desk"); await o.do("close"); await o.do("reveal");
      const m = (await p.ask("mine", own(a.ok))).ok; expect("key" in m).toBe(false); expect(m.mine[0]).toMatchObject({ right: 0, score: 30, own: 6 }); }
  });
  it("no_secret without a proper secret; a new one ends every pass: ORG-1", async () => {
    const made = newSecret(); await box.restart(false, { ADMIN_TOTP: made }); const o = new Organiser(new Post(), made); await o.do("login");
    for (const vars of [{}, { ADMIN_TOTP: made.slice(0, 16) }, { ADMIN_TOTP: made.slice(1) + "1" }] as Record<string, string>[]) { await box.restart(false, vars); for (const line of [new Post(), await Phone.call()]) for (const [what, data] of [["login", { code: "000000" }], ["login", {}], ["desk", { pass: o.pass }]] as const) expect(word(await line.ask(what, data))).toBe("no_secret 503"); }
    await box.restart(); expect(word(await o.say("desk"))).toBe("signed_out 401");
  });
});

describe("the organiser's door", () => {
  it("ten passes at most, for 14 days; one or all can be signed out: ORG-1", async () => {
    // eleven codes would take minutes, so ten passes are put into the database, and one is made with a code
    await box.restart(); const mark = (pass: string) => createHash("sha256").update(pass + "|" + totp).digest("hex"), all = Array.from({ length: 10 }, () => { const x = new Organiser(new Post(), totp); x.pass = "s:" + randomBytes(32).toString("hex"); return x; }), first = all.shift()!;
    await (await organiser()).fresh(); box.stop(); database(db => db.prepare("INSERT INTO meta VALUES ('passes', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify([first, ...all].map(x => ({ m: mark(x.pass), until: Date.now() + 14 * 864e5 - 1000 }))))); await box.start();
    expect(word(await first.say("desk"))).toBe("ok"); const o = new Organiser(new Post(), totp); await o.do("login"); all.push(o);
    expect(word(await first.say("desk"))).toBe("signed_out 401"); expect(word(await all[0].say("desk"))).toBe("ok"); expect((await all[1].say("logout")).ok).toEqual({ bye: true }); expect(word(await all[1].say("desk"))).toBe("signed_out 401"); expect(word(await all[2].say("desk"))).toBe("ok");
    await o.fresh(); expect(word(await all[3].say("desk"))).toBe("ok");                                    // EVT-6
    const hashes = (box.stop(), database(db => (db.prepare("SELECT v FROM meta WHERE k='passes'").get() as { v: string }).v)); expect(hashes.includes(all[3].pass) || hashes.includes(all[3].pass.slice(2)) || hashes.includes(totp)).toBe(false); expect(JSON.parse(hashes).every((p: any) => p.until - Date.now() > 13.9 * 864e5 && p.until - Date.now() <= 14 * 864e5)).toBe(true);
    database(db => db.prepare("UPDATE meta SET v=? WHERE k='passes'").run(JSON.stringify(JSON.parse(hashes).map((p: any, i: number) => i ? p : { ...p, until: Date.now() - 1 })))); await box.start();   // fourteen days later for one of them
    const left = (await Promise.all(all.map(x => x.say("desk")))).map(word); expect(left.filter(w => w === "ok")).toHaveLength(8);
    await all[5].say("logout", { all: true }); for (const x of all) expect(word(await x.say("desk"))).toBe("signed_out 401");
  });
  it("a code works once; wrong ones are counted for each address and for all together, also over sleep, restart and a new round: 7.4", async () => {
    const guess = async (code: string, ip: string) => word((await post([{ id: 1, do: "login", data: { code } }], ip)).body[1]), thief = "10.0.9.1", o = await organiser(new Post(thief)), good = await freshCode(totp), bad = String((+good + 500000) % 1000000).padStart(6, "0");
    expect(await guess(good, thief)).toBe("ok"); for (const c of [good, bad, "", "12345", bad]) expect(await guess(c, thief)).toBe("wrong_code 401");
    const next = await freshCode(totp); expect(await guess(next, thief)).toBe("slow_down 429"); await sleep(); expect(await guess(next, thief)).toBe("slow_down 429"); expect(word(await o.say("desk"))).toBe("ok");
    for (let i = 0; i < 15; i++) expect(await guess(bad, "10.0.8." + Math.floor(i / 4))).toBe("wrong_code 401"); expect(await guess(next, "10.0.7.1")).toBe("slow_down 429"); await o.fresh(); await box.restart(); expect(await guess(next, "10.0.7.1")).toBe("slow_down 429"); expect(word(await o.say("desk"))).toBe("ok"); box.stop();
    database(db => { const { v } = db.prepare("SELECT v FROM meta WHERE k='wrong'").get() as { v: string }, l = JSON.parse(v) as { w: string; until: number }[]; expect(v).not.toMatch(/10\.0\.[789]/); expect(Math.abs(l.find(g => g.w === "*")!.until - Date.now() - 3600000)).toBeLessThan(120000); db.prepare("UPDATE meta SET v=? WHERE k='wrong'").run(JSON.stringify(l.map(g => ({ ...g, until: Date.now() - 1 })))); });
    await box.start(); expect(await guess(await freshCode(totp), thief)).toBe("ok");
  });
});

describe("sleeping and waking", () => {
  it("the object sleeps with open sockets, and wakes with everything: CF-1 CF-5", async () => {
    const o = await organiser(), p = await Phone.call(); await o.fresh(true); const a = await p.ask("join", wheel(o.desk.round)), run = crypto.randomUUID(); p.tell("firsts", { round: o.desk.round, run, firsts: AAA }); await p.until(() => p.view.stats); await wait(9000);
    await sleep(); p.got.length = 0; const b = await p.ask("join", wheel(o.desk.round)); expect(b.ok).toMatchObject({ id: "P0002", place: 2 });
    await p.until(() => p.joined.length === 2); expect("view" in p.got.find(m => !("re" in m))).toBe(true); expect(p.view).toMatchObject({ count: 2, state: "open" });   // it slept: it no longer knew what the phones had been told, so it told everything
    expect(p.view.stats!.c[0]).toEqual([1, 0, 0, 0]); expect((await p.ask("mine", own(a.ok, b.ok))).ok.mine).toHaveLength(2);
    p.got.length = 0; await o.do("desk"); await o.do("close"); await p.until(() => p.view.state === "closed"); expect("patch" in p.got[0]).toBe(true); await o.spin(); const spins = o.desk.spins;
    await sleep(); await o.do("desk"); expect(o.desk.spins).toEqual(spins); expect(word(await o.say("open"))).toBe("spun 409"); expect((await p.ask("join", wheel(o.desk.round))).ok.guest).toBe(true);
    await box.restart(); await o.do("desk"); expect(o.desk).toMatchObject({ count: 3, state: "closed", spins }); expect(o.desk.entries.filter(e => e.guest)).toHaveLength(1);
  });
  it("lamps and the organiser's page live on through a sleep: ORG-9 LOB-3", async () => {
    const o = await organiser(); await o.fresh(); const p = await Phone.call(), page = await Phone.call("/api?desk"); await new Organiser(page, totp).do("login"); p.tell("lamp", { name: "Night", village: "Puri" }); await p.until(() => p.view.lobby?.n === 1); await wait(4500);
    await sleep(); page.got.length = 0; const q = await Phone.call(); expect(q.view.lobby).toMatchObject({ n: 1, names: ["Night"] }); await page.until(() => page.desk?.lobby === 1 && page.got.length, 6000); q.tell("lamp", { name: "Owl", village: "Puri" }); await p.until(() => p.view.lobby?.n === 2); expect(p.view.lobby!.names).toEqual(["Owl", "Night"]);
    q.close(); await p.until(() => p.view.lobby?.n === 1);
  });
  it("at zero it opens by itself, with nobody pressing anything: EVT-3", async () => {
    const o = await organiser(), p = await Phone.call(), old = await Phone.call("/api/live"); await o.fresh(); const at = Date.now() + 4000; await o.do("countdown", { at }); await p.until(() => p.view.start === at); expect(p.view.state).toBe("waiting");
    await p.until(() => p.view.state === "open", 8000); expect(Date.now() - at).toBeLessThan(1500); expect(Date.now()).toBeGreaterThanOrEqual(at); expect(p.view.start).toBeNull(); await old.until(() => old.view.state === "open", 1000);
    // asleep when zero comes
    await o.fresh(); const later = Date.now() + 16000; await o.do("countdown", { at: later }); await p.until(() => p.view.start === later); p.got.length = 0; await p.until(() => p.view.state === "open", 20000); expect(Date.now() - later).toBeLessThan(1500); expect("view" in p.got[0]).toBe(true);
    // stopped: nothing happens
    await o.fresh(); await o.do("countdown", { at: Date.now() + 3500 }); await o.do("stop_countdown"); await wait(5000); await o.do("desk"); expect(o.desk).toMatchObject({ state: "waiting", start: null });
    // switched off when zero came: open as soon as it is back
    await o.do("countdown", { at: Date.now() + 3500 }); box.stop(true); await wait(4000); await box.start(); expect(word((await post([{ id: 1, do: "join", data: wheel(o.desk.round) }])).body[1])).toBe("ok");
  });
});

describe("limits: 7.4", () => {
  it("120 wheels a minute from one address, retries free; another address is not held up", async () => {
    const o = await organiser(); await o.fresh(true); const ip = "10.0.9.9", w = wheel(o.desk.round), send = (list: object[], from = ip) => post(list.map((data, i) => ({ id: i + 1, do: "join", data })), from).then(r => r.body.slice(1).map(word));
    expect(await send([w])).toEqual(["ok"]); for (let i = 0; i < 7; i++) expect(new Set(await send(Array.from({ length: 17 }, () => wheel(o.desk.round))))).toEqual(new Set(["ok"])); expect(await send([wheel(o.desk.round), w])).toEqual(["slow_down 429", "ok"]); expect(await send([wheel(o.desk.round)], "10.0.9.8")).toEqual(["ok"]);
    const p = await Phone.call("/api", ip); expect(word(await p.ask("join", wheel(o.desk.round)))).toBe("slow_down 429");
  });
  it("one connection: 40 lamp changes, 800 first-answer messages, 30 rounds: SRV-3 CF-2", async () => {
    const o = await organiser(), p = await Phone.call(), q = await Phone.call(); await o.fresh(); for (let i = 1; i <= 41; i++) p.tell("lamp", { name: "Lamp " + i, village: "Puri" }); await wait(1500); expect(q.view.lobby!.names).toEqual(["Lamp 40"]);
    await o.do("open"); const { round } = o.desk, firsts = (run: string, a: string) => ({ do: "firsts", data: { round, run, firsts: a.padEnd(24, "-") } }), run = crypto.randomUUID(), sum = (i: number) => q.view.stats?.c[i].reduce((x, y) => x + y, 0) ?? 0;
    p.raw(JSON.stringify([firsts(run, "A")])); p.raw(JSON.stringify([firsts(run, "BB")])); await q.until(() => sum(1)); expect(q.view.stats!.c.slice(0, 2)).toEqual([[1, 0, 0, 0], [0, 1, 0, 0]]);      // a first answer is never replaced
    for (let i = 0; i < 40; i++) p.raw(JSON.stringify([firsts(crypto.randomUUID(), "C")])); await wait(3000); expect(sum(0)).toBe(30);
    for (let i = 0; i < 38; i++) p.raw(JSON.stringify(Array(20).fill(firsts(run, "AB")))); p.raw(JSON.stringify(Array(8).fill(firsts(run, "AB")))); p.raw(JSON.stringify([firsts(run, "ABC")])); await q.until(() => sum(2)); p.raw(JSON.stringify([firsts(run, "ABCD")])); await wait(3000); expect(sum(3)).toBe(0);
    await q.ask("mine", { list: [] }); q.raw(JSON.stringify([firsts(run, "ABCD")])); await q.until(() => sum(3));                                                                    // another phone, or the same one connected anew
  });
  it("3,000 wheels, then full: JOIN-6", async () => {
    const o = await organiser(); await o.fresh(true); const { round } = o.desk, seen = new Set<string>();
    await Promise.all(Array.from({ length: 6 }, async (_, k) => { for (let i = 0; i < 25; i++) { const { body } = await post(Array.from({ length: 20 }, (_, j) => ({ id: j + 1, do: "join", data: wheel(round) })), `10.1.${k}.${i}`); for (const r of body.slice(1)) seen.add(r.ok?.id ?? word(r)); } }));
    expect(seen.size).toBe(3000); expect(seen.has("P3000")).toBe(true); expect(word((await post([{ id: 1, do: "join", data: wheel(round) }], "10.1.9.9")).body[1])).toBe("full 409");
    await o.do("desk"); expect(o.desk.count).toBe(3000); await o.do("close"); await o.spin(); const t = Date.now(); await o.do("reveal"); expect(Date.now() - t).toBeLessThan(5000); expect(o.desk.entries).toHaveLength(3000); expect(o.desk.top).toHaveLength(8);
    await box.restart(); await o.do("desk"); expect(o.desk.count).toBe(3000); await o.fresh();
  });
  it("1,500 screens, then full 503", async () => {
    const all: Phone[] = []; for (let i = 0; i < 15; i++) all.push(...await Promise.all(Array.from({ length: 100 }, () => Phone.call()))); expect(all.filter(p => !p.closed)).toHaveLength(1500);
    await expect(Phone.call()).rejects.toThrow("no socket"); const r = await upgrade(); expect(r).toBe('503 {"error":"full"}'); all[0].close(); await wait(500); const p = await Phone.call(); expect(p.view.state).toBe("waiting");
  });
});
/** What a refused socket is told. */
const upgrade = async () => { const r = await http("GET", "/api", undefined, { origin: ORIGIN, connection: "Upgrade", upgrade: "websocket", "sec-websocket-version": "13", "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==" }); return `${r.status} ${r.text}`; };
