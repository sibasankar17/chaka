// The line to the server. One socket carries everything, because a message there costs a twentieth of a web request;
// plain requests are only for the time without a socket.
import type { Joined, Push, View } from "../../../engine/protocol";
import { SERVER, pause } from "./env";

/** ok · error: the server said no · later: no connection, try again */
export type Result<T> = { ok: T; error?: undefined; later?: undefined } | { error: string; ok?: undefined; later?: undefined } | { later: true; ok?: undefined; error?: undefined };
export interface Listener { view(v: View, joined?: Joined): void; note(text: string): void; opened(): void }
/** The server, or the demo that stands in for it. */
export interface Backend {
  readonly linked: boolean;
  start(on: Listener): void;
  /** After a silence: connect again now. */
  wake(): void;
  say(message: object): void;
  call<T>(path: "join" | "mine", body: object): Promise<Result<T>>;
  state(): Promise<View | null>;
}
const PATIENCE = 12000;

export class Link implements Backend {
  linked = $state(false);
  private ws: WebSocket | null = null; private on!: Listener; private view: View | null = null;
  private wait = 2000; private calls = 0; private asked = new Map<number, (r: Result<never>) => void>();
  /** The server understands calls over the socket. */
  private talks = false;

  start(on: Listener) {
    this.on = on; this.connect();
    setTimeout(async () => { if (this.view) return; const v = await this.state(); if (v && !this.view) this.take(v); }, 5000);
    addEventListener("online", () => { this.wait = 2000; this.connect(); });
    document.addEventListener("visibilitychange", () => this.wake());
  }
  wake() { if (!document.hidden) this.connect(); }
  say(message: object) { if (this.linked) this.ws!.send(JSON.stringify(message)); }

  private connect() {
    if (this.ws || document.hidden) return;
    const ws = this.ws = new WebSocket(SERVER.replace(/^http/, "ws") + "/api/live?v=2");
    ws.onopen = () => { this.linked = true; this.on.opened(); };
    ws.onmessage = e => { this.wait = 2000; try { this.hear(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    ws.onclose = () => {
      this.ws = null; this.linked = this.talks = false; for (const done of this.asked.values()) done({ later: true }); this.asked.clear();
      setTimeout(() => this.connect(), this.wait * (.7 + Math.random() * .6)); this.wait = Math.min(60000, this.wait * 1.7);
    };
  }
  private hear(d: Push | View) {
    if ("view" in d) { this.talks = true; this.take(d.view); }
    else if ("patch" in d) { if (this.view) this.take({ ...this.view, ...d.patch } as View, d.joined); }
    else if ("re" in d) { const done = this.asked.get(d.re); this.asked.delete(d.re); done?.("ok" in d ? { ok: d.ok as never } : verdict(d.status, d.error)); }
    else if ("note" in d) this.on.note(d.note);
    else if ("state" in d) this.take(d);          // a server of v1.0
  }
  private take(v: View, joined?: Joined) { this.view = v; this.on.view(v, joined); }

  call<T>(path: string, body: object): Promise<Result<T>> {
    if (!this.linked || !this.talks) return this.http<T>(path, body);
    const id = ++this.calls;
    return Promise.race([
      new Promise<Result<T>>(done => { this.asked.set(id, done as (r: Result<never>) => void); this.say({ call: path, id, body }); }),
      pause(PATIENCE).then((): Result<T> => { this.asked.delete(id); return { later: true }; }),
    ]);
  }
  async state() { const r = await this.http<View>("state"); return r.ok ?? null; }
  /** text/plain, so that the browser does not send a second request first to ask for permission. */
  private async http<T>(path: string, body?: object): Promise<Result<T>> {
    try {
      const r = await fetch(`${SERVER}/api/${path}`, { signal: AbortSignal.timeout(PATIENCE), ...(body && { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(body) }) });
      const d = await r.json(); return r.ok ? { ok: d } : verdict(r.status, d.error);
    } catch { return { later: true }; }
  }
}
const verdict = (status: number, error: string): Result<never> => status === 429 || status >= 500 ? { later: true } : { error };
