// The line to the server: one address for everything. Normally one open socket, because a message there costs a twentieth
// of a web request; a plain request with the same content is only for the time without a socket.
import type { Command, Do, Joined, Push, Reply, View } from "../../../engine/protocol";
import { SERVER, pause } from "./env";

/** ok · error: the server said no · later: no connection or a busy server, try again (`why`: what the server said, if it said anything) */
export type Result<T> = { ok: T; error?: undefined; later?: undefined } | { error: string; ok?: undefined; later?: undefined } | { later: true; why?: string; ok?: undefined; error?: undefined };
export interface Listener { view(v: View, joined?: Joined): void; note(text: string): void; opened(): void; desk?(d: object): void }
/** The server, or the demo that stands in for it. */
export interface Backend {
  readonly linked: boolean;
  start(on: Listener): void;
  /** After a silence: connect again now. */
  wake(): void;
  /** Needs no answer, and is not kept: the current state is told again after reconnecting. */
  tell(what: Do, data: unknown): void;
  ask<T>(what: Do, data: unknown): Promise<Result<T>>;
  /** A state that came with a reply. */
  take(v: View): void;
  /** Something should have happened by now: ask what the state is. */
  refresh(): void;
}
const PATIENCE = 12000, OPENING = 25000, AWAY = 30000;
/** What a phone must not miss. */
const gist = (v: View | null) => v && [v.round, v.state, v.start, v.spins.length].join();

export class Link implements Backend {
  linked = $state(false);
  private ws: WebSocket | null = null; private on!: Listener; private view: View | null = null; private known = false;
  private wait = 2000; private calls = 0; private asked = new Map<number, (r: Result<never>) => void>(); private again = 0; private left = 0;
  /** `room`: "" for a phone, "?desk" for the organiser's page. */
  constructor(private readonly room = "") {}

  start(on: Listener) {
    this.on = on; this.connect();
    setTimeout(() => { if (!this.known && !this.room) void this.post([]); }, 5000);
    addEventListener("online", () => { this.wait = 2000; this.connect(); }); addEventListener("offline", () => this.gone());
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.left = Date.now(); else { this.wake(); if (this.linked && !this.room && Date.now() - this.left > AWAY) void this.check(); } });
  }
  /** Back after a while: a line may have died without a word. If the server tells something else than the line did, it is opened anew. */
  private async check() { const ws = this.ws, old = gist(this.view); await this.post([]); if (gist(this.view) !== old) this.gone(ws); }
  wake() { if (!document.hidden) { this.wait = Math.min(this.wait, 2000); this.connect(); } }

  private connect() {
    if (this.ws || document.hidden) return; clearTimeout(this.again);
    const ws = this.ws = new WebSocket(SERVER.replace(/^http/, "ws") + "/api" + this.room);
    ws.onopen = () => { this.linked = true; this.on.opened(); };
    ws.onmessage = e => { this.wait = 2000; try { this.hear(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    ws.onclose = () => this.gone(ws);
    setTimeout(() => { if (ws.readyState === WebSocket.CONNECTING) this.gone(ws); }, OPENING);      // on a weak signal a browser may try the same dead line for minutes
  }
  /** The line is dead. A phone that loses its signal is not told so for a long time, so nobody waits for the socket to say it. */
  private gone(ws = this.ws) {
    if (!ws || this.ws !== ws) return; ws.onopen = ws.onmessage = ws.onclose = null; ws.close(); this.ws = null; this.linked = false;
    for (const done of this.asked.values()) done({ later: true }); this.asked.clear();
    this.again = window.setTimeout(() => this.connect(), this.wait * (.7 + Math.random() * .6)); this.wait = Math.min(60000, this.wait * 1.7);
  }
  refresh() { void this.post([]); }
  /** Closes the line for a moment; it comes back by itself. */
  drop() { this.gone(); }
  private hear(d: Push) {
    if ("view" in d) this.take(d.view);
    else if ("patch" in d) { if (!this.view) return; const [one, ...more] = d.joined ?? [], v = { ...this.view, ...d.patch } as View; this.take(v, one); for (const j of more) this.on.view(v, j); }
    else if ("re" in d) { const done = this.asked.get(d.re); this.asked.delete(d.re); done?.(verdict(d)); }
    else if ("note" in d) this.on.note(d.note);
    else if ("desk" in d) this.on.desk?.(d.desk);
  }
  /** Every state comes in here, also one that stands in a reply. A plain request may be answered later than the line: an older state never replaces a newer one. */
  take(v: View, joined?: Joined) { if (this.view && v.now < this.view.now) return; this.view = v; this.known = true; this.on.view(v, joined); }

  tell(what: Do, data: unknown) { if (this.linked) this.ws!.send(JSON.stringify([{ id: ++this.calls, do: what, data } satisfies Command])); }
  async ask<T>(what: Do, data: unknown): Promise<Result<T>> {
    const id = ++this.calls, list: Command[] = [{ id, do: what, data }], ws = this.ws; if (!this.linked || !ws) return this.post<T>(list);
    return Promise.race([
      new Promise<Result<T>>(done => { this.asked.set(id, done as (r: Result<never>) => void); ws.send(JSON.stringify(list)); }),
      pause(PATIENCE).then((): Result<T> => { if (this.asked.has(id)) this.gone(); return { later: true }; }),
    ]);
  }
  /** The same content as a plain request. As text/plain the browser does not first ask for permission with a second request. */
  private async post<T>(list: Command[]): Promise<Result<T>> {
    try {
      const r = await fetch(SERVER + "/api", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(list), signal: AbortSignal.timeout(PATIENCE) });
      const all = await r.json() as Push[] | { error: string }; if (!Array.isArray(all)) return verdict({ re: 0, error: all.error, status: r.status });
      let mine: Result<T> = { later: true }; for (const d of all) if ("re" in d) mine = verdict(d); else this.hear(d);
      return mine;
    } catch { return { later: true }; }
  }
}
const verdict = <T>(d: Reply): Result<T> => "ok" in d ? { ok: d.ok as T } : d.status === 429 || d.status >= 500 ? { later: true, why: d.error } : { error: d.error };
