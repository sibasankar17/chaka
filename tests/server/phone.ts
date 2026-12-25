// Whoever talks to the server in these tests: over the socket, or by plain requests with the same content.
import { ORIGIN, PORT, http, wait } from "./box";
import type { Desk, Joined, JoinReply, MineReply, Push, Reply, View } from "../../engine/protocol";

/** Everything the server has said to anybody, to look for what must never be in it. Kept in memory only. */
export const heard: string[] = [];
export type Said = { ok?: any; error?: string; status?: number };
/** "ok", or the refusal with its status. */
export const word = (r: Said) => r.error ? `${r.error} ${r.status}` : "ok";
export interface Line { readonly way: string; view: View; ask(what: string, data?: unknown): Promise<Said>; close(): void }
let addresses = 0;
/** Everybody at an address of their own, so that one test does not use up the wheels a minute of another. */
const address = () => { const n = ++addresses; return `10.9.${n >> 8}.${n & 255}`; };
const open: { close(): void }[] = [];
export const hangUp = () => { for (const x of open.splice(0)) x.close(); };

export class Phone implements Line {
  readonly way = "socket"; view!: View; desk: Desk | null = null; closed = false;
  readonly got: any[] = []; readonly joined: Joined[] = []; readonly notes: string[] = [];
  private ws!: WebSocket; private no = 0; private readonly asked = new Map<number, (r: Said) => void>();
  /** `path`: "/api", "/api?desk" for the organiser's page, "/api/live" for a page of version 1. */
  static async call(path = "/api", ip = address()): Promise<Phone> {
    const p = new Phone(), W = WebSocket as unknown as new (url: string, o: object) => WebSocket; open.push(p);
    p.ws = new W(`ws://127.0.0.1:${PORT}${path}`, { headers: { origin: ORIGIN, "cf-connecting-ip": ip } });
    p.ws.onmessage = e => { heard.push(e.data); p.hear(JSON.parse(e.data)); }; p.ws.onclose = () => { p.closed = true; };
    await new Promise<void>((done, fail) => { p.ws.onopen = () => done(); p.ws.onerror = () => fail(new Error("no socket")); });
    if (path !== "/api?desk") await p.until(() => p.got.length > 0); return p;
  }
  private hear(d: any) {
    this.got.push(d); const m = d as Push;
    if ("re" in m) { this.asked.get(m.re)?.(m as Said); this.asked.delete(m.re); }
    else if ("view" in m) this.view = m.view;
    else if ("patch" in m) { this.view = { ...this.view, ...m.patch } as View; if (m.joined) this.joined.push(...m.joined); }
    else if ("note" in m) this.notes.push(m.note); else if ("desk" in m) this.desk = m.desk;
    else { const { joined, ...v } = d; if (joined) this.joined.push(joined); this.view = v.state ? v : { ...this.view, ...v }; }      // version 1
  }
  raw(s: string) { this.ws.send(s); }
  tell(what: string, data?: unknown) { this.raw(JSON.stringify([{ id: ++this.no, do: what, data }])); }
  ask(what: string, data?: unknown): Promise<Said> {
    const id = ++this.no; this.raw(JSON.stringify([{ id, do: what, data }]));
    return Promise.race([new Promise<Said>(r => this.asked.set(id, r)), wait(12000).then(() => ({ error: "no reply" }))]);
  }
  async until(ok: () => unknown, ms = 15000) { for (const end = Date.now() + ms; !ok();) { if (Date.now() > end) throw new Error("waited in vain for " + ok); await wait(15); } }
  close() { try { this.ws.close(); } catch { /* gone */ } }
}

export const post = async (list: unknown, ip = address(), path = "/api", headers: Record<string, string> = {}) => {
  const r = await http("POST", path, typeof list === "string" ? list : JSON.stringify(list), { origin: ORIGIN, "content-type": "text/plain", ...headers }, ip);
  heard.push(r.text); return { status: r.status, body: JSON.parse(r.text) };
};
export class Post implements Line {
  readonly way = "POST"; view!: View; private no = 0;
  constructor(private readonly ip = address()) {}
  async ask(what: string, data?: unknown): Promise<Said> {
    const id = ++this.no, { status, body } = await post([{ id, do: what, data }], this.ip); if (!Array.isArray(body)) return { ...body, status };
    this.view = (body[0] as { view: View }).view; const r = body[1] as Reply; if (r.re !== id) throw new Error("the reply names another command"); return r;
  }
  close() {}
}

/** The organiser: knows what the page shows, and says so with every button, as the page does. */
export class Organiser {
  pass = ""; desk!: Desk;
  constructor(readonly line: Line, private readonly pin: string) {}
  get seen() { return { round: this.desk.round, state: this.desk.state, spins: this.desk.spins.length }; }
  async say(what: string, data: object = {}, seen: object = this.desk ? this.seen : {}): Promise<Said> {
    const r = await this.line.ask(what, { pass: this.pass || this.pin, seen, ...data });
    if (r.ok?.entries) this.desk = r.ok; if (r.ok?.pass) this.pass = r.ok.pass; return r;
  }
  /** Must work. */
  async do(what: string, data: object = {}) { const r = await this.say(what, data); if (r.error) throw new Error(`${what}: ${word(r)}`); return this.desk; }
  /** Looks again, then a new round. */
  async fresh(open = false) { await this.do("desk"); await this.do("reset", { confirm: "DELETE ALL" }); if (open) await this.do("open"); return this.desk; }
  async spin() { return this.do("spin", { n: this.desk.spins.length }); }
}

let n = 0;
/** A new wheel for `join`. */
export const wheel = (round: string | undefined, answers = "A".repeat(24), more: object = {}) =>
  ({ req: crypto.randomUUID(), round, name: "Player " + ++n, village: "Village " + n % 5, answers, helped: 0, ...more });
export const own = (...l: JoinReply[]) => ({ list: l.map(({ id, token }) => ({ id, token })) });
export type { JoinReply, MineReply, View };
