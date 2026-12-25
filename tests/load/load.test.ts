// A whole event with many phones, as the game's own pages behave: everybody connects at once, plays, and presses the last button
// in the same second. Counted by tests/load/server.ts: what the database reads and writes, and what Cloudflare would charge.
// From that the day of 7.5 is worked out: 3 hours, 10 reconnects for each phone, the object waking every 10 seconds.
import { afterAll, beforeAll, expect, it } from "vitest";
import { join } from "node:path";
import { Box, ORIGIN, PORT, http, secrets, wait } from "../server/box";
import { Organiser, Post } from "../server/phone";
import type { Push, View } from "../../engine/protocol";

const N = Number(process.env.PHONES) || 100, HOURS = 3, RECONNECTS = 10, PER_ADDRESS = 100, box = new Box(join(process.cwd(), "tests/load/server.ts"));
interface Count { read: number; written: number; wakes: number; alarms: number; requests: number; screens: number; messages: number }
const count = async (): Promise<Count> => JSON.parse((await http("GET", "/count")).text);
const between = (a: Count, b: Count) => Object.fromEntries(Object.keys(a).map(k => [k, b[k as keyof Count] - a[k as keyof Count]])) as unknown as Count;
const stat = (l: number[]) => { const a = [...l].sort((x, y) => x - y), q = (p: number) => Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))]); return a.length ? `half under ${q(.5)} ms, 95 % under ${q(.95)} ms, slowest ${q(1)} ms` : "none"; };
const say = (...l: unknown[]) => console.log("LOAD", ...l), any = (n: number) => Math.random() * n;

const why = new Map<string, number>();
/** One phone. It keeps its wheel until the server has answered, and asks again after a cut, a busy server or 12 seconds. */
class Player {
  view: View | null = null; bytes = 0; dropped = 0; again = 0; opened = 0; answers = "-".repeat(24); wheel: { id: string; token: string; place: number; guest?: true } | null = null; tries = 0; took = 0; refused = "";
  private ws: WebSocket | null = null; private no = 0; private leaving = false; private readonly asked = new Map<number, (r: any) => void>();
  readonly run = crypto.randomUUID(); readonly name: string; readonly village: string; private readonly ip: string;
  constructor(readonly i: number) { this.name = "Player " + (i + 1); this.village = "Village " + i % 40; this.ip = `10.2.0.${Math.floor(i / PER_ADDRESS)}`; }
  /** As the page does: again after two seconds, then a little later each time. */
  async connect() { const t = performance.now(); for (let pause = 2000; ; pause *= 1.7) try { await this.dial(); return performance.now() - t; } catch { this.again++; await wait(pause * (.7 + any(.6))); } }
  private async dial() {
    const W = WebSocket as unknown as new (url: string, o: object) => WebSocket, ws = this.ws = new W(`ws://127.0.0.1:${PORT}/api`, { headers: { origin: ORIGIN, "cf-connecting-ip": this.ip } }); let up = false;
    await new Promise<void>((done, fail) => {
      ws.onmessage = e => { up = true; this.bytes += e.data.length; this.hear(JSON.parse(e.data)); done(); };
      ws.onclose = e => { if (this.ws === ws) { this.ws = null; if (up && !this.leaving) { this.dropped++; why.set(`${e.code} ${e.reason}`, (why.get(`${e.code} ${e.reason}`) ?? 0) + 1); void this.connect().then(() => this.greet()); } for (const f of this.asked.values()) f({ later: true }); this.asked.clear(); } fail(new Error("closed")); }; ws.onerror = () => fail(new Error("no socket"));
    });
  }
  private hear(d: Push) {
    if ("re" in d) { this.asked.get(d.re)?.(d); this.asked.delete(d.re); return; }
    const was = this.view?.state; if ("view" in d) this.view = d.view; else if ("patch" in d) this.view = { ...this.view, ...d.patch } as View; if (this.view?.state === "open" && was !== "open") this.opened = Date.now();
  }
  tell(what: string, data: unknown) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify([{ id: ++this.no, do: what, data }])); }
  ask(what: string, data: unknown): Promise<any> { const id = ++this.no; if (this.ws?.readyState !== WebSocket.OPEN) return Promise.resolve({ later: true }); return Promise.race([new Promise(r => { this.asked.set(id, r); this.ws!.send(JSON.stringify([{ id, do: what, data }])); }), wait(12000).then(() => ({ later: true }))]); }
  async cut() { this.leaving = true; const ws = this.ws; this.ws = null; ws?.close(); for (const f of this.asked.values()) f({ later: true }); this.asked.clear(); await wait(200 + any(800)); this.leaving = false; await this.connect(); this.greet(); }
  /** What a page tells after every connection. */
  greet() { if (this.view!.state === "waiting") this.tell("lamp", { name: this.name, village: this.village }); else if (this.view!.state === "open") this.firsts(); }
  firsts() { this.tell("firsts", { round: this.view!.round, run: this.run, firsts: this.answers }); }
  async play() { for (let q = 0; q < 24; q++) { await wait(1000 + any(1500)); this.answers = this.answers.slice(0, q) + "ABCD"[Math.floor(any(4))] + this.answers.slice(q + 1); this.firsts(); if (q === this.i % 24) await this.cut(); } }
  /** `cutOff`: the connection goes just after sending, before the reply. */
  async send(cutOff: boolean) {
    const t = performance.now(), body = { req: crypto.randomUUID(), round: this.view!.round, name: this.name, village: this.village, answers: this.answers, helped: this.i % 5 };
    while (!this.wheel && !this.refused) {
      this.tries++; const reply = this.ask("join", body); if (cutOff && this.tries === 1) await this.cut(); const r = await reply;
      if (r.ok) this.wheel = r.ok; else if (r.error && r.status !== 429 && r.status < 500) this.refused = r.error; else await wait(2000 + any(3000));
    }
    this.took = performance.now() - t;
  }
  close() { this.leaving = true; this.ws?.close(); }
}

beforeAll(() => box.start()); afterAll(() => box.end());
it(`${N} phones`, async () => {
  const o = new Organiser(new Post("10.3.0.1"), secrets().totp); await o.do("login"); await o.fresh(); const start = await count(), T0 = Date.now(), all = Array.from({ length: N }, (_, i) => new Player(i));
  say(`all ${N} connect at once: ${stat(await Promise.all(all.map(p => p.connect())))}; tried again ${all.reduce((s, p) => s + p.again, 0)} times`);
  for (const p of all) p.greet(); for (let i = 0; i < 60 && !all.every(p => p.view!.lobby?.n === N); i++) await wait(500); expect(all.every(p => p.view!.lobby?.n === N)).toBe(true); say(`lobby: every phone sees ${N} lamps`);
  const at = Date.now() + 8000; await o.do("desk"); await o.do("countdown", { at }); await wait(at - Date.now()); for (let i = 0; i < 60 && !all.every(p => p.opened); i++) await wait(250); expect(all.every(p => p.opened >= at)).toBe(true); say(`start by itself: ${stat(all.map(p => p.opened - at))} after zero`);
  const played = await count(), P = Date.now(); await Promise.all(all.map(p => p.play())); const playing = (Date.now() - P) / 1000; await wait(4000); const sums = all.map(p => Math.min(...p.view!.stats!.c.map(c => c.reduce((a, b) => a + b, 0)))); expect(sums.every(s => s === N)).toBe(true); say(`answers: ${24 * N} sent, one cut for each phone; every phone knows of ${N} for every question`);
  await wait(9000); const joining = await count(), saves = between(played, joining);
  await Promise.all(all.map((p, i) => p.send(i % 10 === 0))); const J = Date.now(); while (all.some(p => p.view!.count !== N) && Date.now() - J < 60000) await wait(250); const joined = await count(), joins = between(joining, joined);
  say(`all press the last button in the same second, one in ten is cut off before the reply: ${stat(all.map(p => p.took))}; sent ${all.reduce((s, p) => s + p.tries, 0)} times; connections lost ${all.reduce((s, p) => s + p.dropped, 0)} ${JSON.stringify([...why])}`); say(box.use());
  expect(all.map(p => p.refused).filter(Boolean)).toEqual([]); expect(new Set(all.map(p => p.wheel!.id)).size).toBe(N); expect(new Set(all.map(p => p.wheel!.place)).size).toBe(N); expect(all.some(p => p.wheel!.guest)).toBe(false);
  await o.do("desk"); expect(o.desk.count).toBe(N); const kept = new Map(o.desk.entries.map(e => [e.id, e])); for (const p of all) expect(kept.get(p.wheel!.id)).toMatchObject({ name: p.name, village: p.village, answers: p.answers }); say(`wheels: ${N} sent, ${kept.size} saved, every one with its own answers`);
  // the object falls asleep with every phone connected, and somebody wakes it
  const wakes: Count[] = [], slow: number[] = []; for (let i = 0; i < 3; i++) { await wait(13000); const a = await count(), t = performance.now(); await all[i].ask("mine", { list: [all[i].wheel] }); slow.push(performance.now() - t); await wait(500); wakes.push(between(a, await count())); }
  expect(wakes.map(w => w.wakes)).toEqual([1, 1, 1]); say(`one wake-up reads ${wakes.map(w => w.read).join(", ")} rows, writes ${wakes.map(w => w.written).join(", ")}, and answers after ${Math.max(...slow).toFixed()} ms`);
  const steering = await count(); await o.do("desk"); await o.do("close"); for (let i = 0; i < 5; i++) await o.spin(); const t = Date.now(); await o.do("reveal"); say(`reveal: ${Date.now() - t} ms`);
  const mine = await Promise.all(all.map(p => p.ask("mine", { list: [{ id: p.wheel!.id, token: p.wheel!.token }] }))); expect(mine.every(m => m.ok.mine.length === 1 && m.ok.mine[0].rank > 0)).toBe(true); for (let i = 0; i < 40 && !all.every(p => p.view!.top); i++) await wait(250); expect(all.every(p => p.view!.top?.length === 8 && p.view!.count === N)).toBe(true);
  const end = await count(), sum = between(start, end), steer = between(steering, end); expect(all.reduce((s, p) => s + p.dropped, 0)).toBe(0);
  say(`end: every phone shows the winners; no connection lost; received per phone ${Math.round(all.reduce((s, p) => s + p.bytes, 0) / N / 1024)} KB; the whole event took ${Math.round((Date.now() - T0) / 1000)} s`); say("counted:", JSON.stringify(sum));
  // the day of 7.5, from what was counted
  const seconds = HOURS * 3600, wake = Math.max(...wakes.map(w => w.read)), saved = saves.written / playing;       // rows a second while people play
  const connects = N * (RECONNECTS + 1), day = { rowsRead: seconds / 10 * wake + steer.read, rowsWritten: Math.round(seconds * saved) + joins.written + steer.written, workerRequests: connects + steer.requests, objectRequests: connects + steer.requests + Math.ceil(sum.messages / 20), gbSeconds: seconds * .128 };
  say("saving first answers, while playing:", JSON.stringify(saves)); say("wheels:", JSON.stringify(joins)); say("organiser and winners:", JSON.stringify(steer)); say(`one event day with ${N} players:`, JSON.stringify(day));
  if (N <= 100) expect(day.rowsRead).toBeLessThan(500000); expect(day.rowsRead).toBeLessThan(5e6); for (const x of [day.rowsWritten, day.workerRequests, day.objectRequests]) expect(x).toBeLessThan(1e5);
  for (const p of all) p.close(); await wait(1000); await o.fresh();
});
