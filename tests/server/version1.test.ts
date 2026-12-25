// Pages of version 1 on this server: SRV-1. One conversation is held twice, with the server of version 1.0 as it was released
// and with ours; what they say must be the same, except for what the spec changed on purpose. Paper sheets are gone.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { Box, ORIGIN, http, secrets, wait } from "./box";
import { Organiser, Phone, Post, freshCode, hangUp, wheel, own } from "./phone";

const { pin, totp, key } = secrets(), box = new Box(), AAA = "A".repeat(24);
type Answer = { status: number; body: any };
const say = async (method: string, path: string, body?: unknown, pass?: string): Promise<Answer> => {
  const r = await http(method, "/api/" + path, body === undefined || typeof body === "string" ? body as string : JSON.stringify(body), { origin: ORIGIN, "content-type": "application/json", ...(pass && { authorization: "Bearer " + pass }) }, "10.0.0.7");
  return { status: r.status, body: JSON.parse(r.text) };
};
/** Without what differs from one run to the next, and never with the key itself. `round` and `started` are new in version 2. */
function plain(x: any, k = ""): any {
  if (Array.isArray(x)) return x.map(y => plain(y));
  if (x && typeof x === "object") {
    const spin = "hits" in x; return Object.fromEntries(Object.entries(x).filter(([n]) => n !== "round" && n !== "started")
      .map(([n, v]) => [n, spin && n === "q" ? "a question" : spin && n === "names" ? [...v as string[]].sort() : plain(v, n)]));
  }
  if (k === "now" || k === "at" || k === "start" && x !== null) return "a time";
  if (k === "token" || k === "pass") return "a secret";
  return k === "key" && typeof x === "string" ? x === key ? "the key" : "a wrong key" : x;
}
const old = (answers: string, name: string, village: string, more: object = {}) => ({ req: crypto.randomUUID(), name, village, answers, src: "phone", helped: 0, ...more });

/** A whole event as the two pages of version 1 hold it. Version 1 signs in with the PIN, version 2 with a code. */
async function event(released: boolean) {
  const told: Record<string, unknown> = {}, keep = (what: string, r: Answer) => { expect(what in told, what).toBe(false); told[what] = plain(r); return r.body; };
  const login = async () => say("POST", "admin", { do: "login" }, released ? pin : await freshCode(totp)); let pass = (await login()).body.pass; const admin = async (what: string, body: object) => keep(what, await say("POST", "admin", body, pass));
  await say("POST", "admin", { do: "places", list: ["Puri"] }, pass);             // the second conversation begins on the state of the first
  await admin("reset", { do: "reset", confirm: "DELETE ALL" }); await admin("places first", { do: "places", list: ["Puri", " Konark ", "puri"] });
  const phone = await Phone.call("/api/live"); phone.got.length = 0;
  pass = keep("login", await login()).pass; await admin("list", { do: "list" }); keep("state", await say("GET", "state"));
  keep("too early", await say("POST", "join", old(AAA, "Asha", "Puri")));
  phone.raw(JSON.stringify({ lobby: { name: "Asha", village: "Puri" } })); await phone.until(() => phone.view.lobby?.n === 1); await admin("one lamp", { do: "list" });
  phone.raw(JSON.stringify({ lobby: null })); await phone.until(() => phone.view.lobby?.n === 0);
  await admin("note", { do: "note", text: "Food is ready" }); await admin("empty note", { do: "note", text: " " });
  await admin("soon", { do: "countdown", at: Date.now() + 1000 }); await admin("countdown", { do: "countdown", at: Date.now() + 60000 }); await admin("stop", { do: "stop_countdown" }); await admin("open", { do: "open" });
  // the phones play
  phone.raw(JSON.stringify({ run: crypto.randomUUID(), firsts: "AB" + "-".repeat(22) })); await phone.until(() => phone.view.stats); await wait(300);
  const a = old(AAA, "Asha", "Puri", { helped: 8 }), first = keep("join", await say("POST", "join", a)); await phone.until(() => phone.joined.length === 1); keep("join again", await say("POST", "join", a));
  keep("same name", await say("POST", "join", old(AAA, "asha.", "PURI"))); keep("no name", await say("POST", "join", old(AAA, " ", "Puri"))); keep("bad answers", await say("POST", "join", old("ABC", "Bina", "Puri")));
  keep("no request id", await say("POST", "join", { ...a, req: "x" })); keep("from nowhere", await say("POST", "join", old(AAA, "Bina", "Puri", { src: "fax" })));
  for (const [i, name] of ["Bina", "Chitra", "Dilip"].entries()) { keep("join " + name, await say("POST", "join", old(AAA, name, i < 2 ? "Puri" : "Konrak"))); await phone.until(() => phone.joined.length === i + 2); }      // wheels that come in the same half second are told of together
  keep("mine", await say("POST", "mine", own(first))); keep("mine, wrong", await say("POST", "mine", { list: 5 })); keep("nobody's", await say("POST", "mine", { list: [{ id: "P0001", token: "x" }] }));
  // the organiser puts things right, closes, spins, reveals
  await admin("edit", { do: "edit", id: "P0002", name: "Bina Das", village: "Puri" }); await admin("rename", { do: "edit", from: "Konrak", village: "Konark" }); await admin("edit nobody", { do: "edit", id: "P0099", name: "x", village: "y" }); await admin("edit to a used name", { do: "edit", id: "P0002", name: "Asha", village: "Puri" });
  await admin("spin too early", { do: "spin", n: 0 }); await admin("close", { do: "close" }); await admin("spin", { do: "spin", n: 0 }); await admin("double tap", { do: "spin", n: 0 }); await admin("spin 2", { do: "spin", n: 1 }); await admin("take back", { do: "unspin", n: 2 });
  await admin("open after a spin", { do: "open" }); keep("mine before the reveal", await say("POST", "mine", own(first))); await admin("reveal", { do: "reveal" }); keep("winners", await say("GET", "state")); keep("mine after it", await say("POST", "mine", own(first)));
  await admin("remove", { do: "remove", id: "P0003" }); await admin("remove nobody", { do: "remove", id: "P0003" }); await admin("not a word", { do: "dance" }); await admin("reset without a word", { do: "reset" });
  // what is no request at all
  for (const [method, path, body] of [["POST", "state", {}], ["GET", "join"], ["GET", "live"], ["POST", "nothing", {}], ["POST", "join", "{"], ["POST", "join", "5"], ["POST", "join", JSON.stringify("x".repeat(7000))], ["POST", "join", JSON.stringify("x".repeat(25000))]] as [string, string, unknown?][])
    keep(`${method} ${path} ${String(body).slice(0, 3)} ${JSON.stringify(body)?.length}`, await say(method, path, body));
  await admin("reset at the end", { do: "reset", confirm: "DELETE ALL" }); const was = pass; await admin("logout", { do: "logout" }); pass = was; await admin("signed out", { do: "list" });
  await phone.until(() => phone.view.state === "waiting" && !phone.view.count); await wait(700);
  // over the socket: the same news in the same order; version 1 sometimes says a thing twice
  const news = phone.got.map(m => JSON.stringify(sorted(plain(m)))).filter((m, i, l) => m !== l[i - 1]);
  return { told, news };
}
const sorted = (x: any): any => Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x;

afterEach(() => hangUp()); afterAll(() => box.end());

describe("SRV-1", () => {
  let before: Awaited<ReturnType<typeof event>>;
  beforeAll(async () => { await box.start(undefined, true); before = await event(true); box.stop(); await box.start(); });
  it("every address answers as version 1.0 did, status and content", async () => {
    const now = await event(false); expect(Object.keys(before.told).length).toBeGreaterThan(50); expect(now.told).toEqual(before.told); expect(now.news.map(m => JSON.parse(m))).toEqual(before.news.map(m => JSON.parse(m)));
  });
  it("both versions side by side in one event; only the spec's changes differ: 4.5 EVT-2 EVT-5, no paper", async () => {
    const o = new Organiser(new Post(), totp); await o.do("desk"); await o.fresh(true); const one = await Phone.call("/api/live"), two = await Phone.call();
    const a = await say("POST", "join", old(AAA, "Old page", "Puri")); await one.until(() => one.joined.length === 1); const b = await two.ask("join", wheel(o.desk.round, AAA, { name: "New page", village: "Konark" })); expect([a.status, a.body.id, b.ok.id]).toEqual([201, "P0001", "P0002"]);
    await one.until(() => one.joined.length === 2); await two.until(() => two.joined.length === 2); expect(one.view).toMatchObject({ count: 2, recent: [{ name: "New page", src: "phone" }, { name: "Old page", src: "phone" }] }); expect(one.got.every(m => !("patch" in m) && !("view" in m))).toBe(true);
    expect((await say("POST", "join", old(AAA, "Sheet", "Puri", { src: "paper", sheet: "K0001" }))).body).toEqual({ error: "bad" });
    await o.do("desk"); await o.do("close"); expect((await say("POST", "admin", { do: "countdown", at: Date.now() + 60000 }, o.pass)).body).toEqual({ error: "cannot_count" }); expect((await say("POST", "join", old(AAA, "Late", "Puri"))).status).toBe(201);
    await say("POST", "admin", { do: "spin", n: 0 }, o.pass); await two.until(() => two.view.spins.length === 1); expect(two.view.spins[0].hits).toBe(3); const g = await say("POST", "join", old(AAA, "Too late", "Puri")); expect([g.status, g.body.guest]).toEqual([201, true]);
    await say("POST", "admin", { do: "reveal" }, o.pass); await one.until(() => one.view.top); expect(one.view.top!.map(t => t.name).sort()).toEqual(["Late", "New page", "Old page"]); expect((await say("POST", "mine", own(g.body))).body.mine[0]).toMatchObject({ guest: true, built: 24 });
  });
  it("one version takes the event over from the other, in the middle of it and back: 7.3", async () => {
    box.stop(); await box.start(undefined, true); const admin = (body: object, pass = pin) => say("POST", "admin", body, pass);
    await admin({ do: "reset", confirm: "DELETE ALL" }); await admin({ do: "places", list: ["Puri", "Konark"] }); const { pass } = (await admin({ do: "login" })).body; await admin({ do: "open" });
    const w = old(AAA, "Asha", "Puri", { helped: 4 }), a = (await say("POST", "join", w)).body; await say("POST", "join", old("B".repeat(24), "Bina", "Konark")); await admin({ do: "close" }); const was = (await admin({ do: "spin", n: 0 })).body;
    box.stop(); await box.start(); const o = new Organiser(new Post(), totp); await o.do("login"); expect(plain(o.desk)).toMatchObject({ state: "closed", places: ["Puri", "Konark"], count: 2, screens: 0 }); expect(o.desk.spins).toEqual(was.spins);
    const bare = (l: any[]) => l.map(({ src: _, ...e }) => e); expect(o.desk.entries).toEqual(bare(was.entries)); const again = await say("POST", "join", w); expect([again.status, again.body.id, again.body.token === a.token]).toEqual([200, a.id, true]);
    expect((await say("POST", "join", old(AAA, "Guest", "Puri"))).body).toMatchObject({ id: "P0003", guest: true }); await o.do("desk"); await o.spin(); await o.do("reveal");
    box.stop(); await box.start(undefined, true); const back = (await admin({ do: "list" }, pass)).body; expect(back).toMatchObject({ state: "revealed", count: 3, places: ["Puri", "Konark"] }); expect(back.spins).toEqual(o.desk.spins); expect(back.entries.map((e: any) => e.id).sort()).toEqual(["P0001", "P0002", "P0003"]);
    expect((await say("POST", "mine", own(a))).body.key === key).toBe(true); expect((await admin({ do: "reset", confirm: "DELETE ALL" })).body).toMatchObject({ state: "waiting", count: 0, places: ["Puri", "Konark"] });
  });
});
