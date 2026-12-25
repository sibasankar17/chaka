// Konark's server with a counter beside it: rows read and written, wake-ups, requests and messages. Only for the load test.
// The numbers are kept outside the object, so asking for them at /count does not wake it.
import front, { Game as Konark } from "../../quizzes/konark/server";
import type { Env } from "../../server/src/index";

const n = { read: 0, written: 0, wakes: 0, alarms: 0, requests: 0, screens: 0, messages: 0 };
let cursors: SqlStorageCursor<Record<string, SqlStorageValue>>[] = [], watched = false;
function watch(storage: DurableObjectStorage) {
  if (watched) return; watched = true;
  const sql = Object.getPrototypeOf(storage.sql) as SqlStorage, exec = sql.exec, box = Object.getPrototypeOf(storage) as DurableObjectStorage, set = box.setAlarm, off = box.deleteAlarm;
  sql.exec = function (this: SqlStorage, ...a: Parameters<typeof exec>) { const c = exec.apply(this, a);if (!a[0].includes("__miniflare")) cursors.push(c); return c; } as typeof exec;
  box.setAlarm = function (this: DurableObjectStorage, ...a: Parameters<typeof set>) { n.written++; return set.apply(this, a); };      // Cloudflare counts an alarm as a row written
  box.deleteAlarm = function (this: DurableObjectStorage, ...a: Parameters<typeof off>) { n.written++; return off.apply(this, a); };
}
export class Game extends Konark {
  constructor(ctx: DurableObjectState, env: Env) { watch(ctx.storage); super(ctx, env); n.wakes++; }
  override fetch(req: Request) { if (req.headers.get("upgrade") === "websocket") n.screens++; else n.requests++; return super.fetch(req); }
  override alarm() { n.alarms++; return super.alarm(); }
  override webSocketMessage(w: WebSocket, m: string | ArrayBuffer) { n.messages++; return super.webSocketMessage(w, m); }
}
export default {
  fetch(req, env) {
    if (new URL(req.url).pathname !== "/count") return front.fetch(req, env);
       for (const c of cursors) { n.read += c.rowsRead; n.written += c.rowsWritten; } cursors = [];
    return Response.json(n);
  },
} satisfies ExportedHandler<Env>;
