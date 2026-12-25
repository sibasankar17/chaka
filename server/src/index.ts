// The Worker in front: lets in only real requests from the game's own pages, so that nothing else costs anything further in.
// A quiz's server.ts hands its content over and exports the two parts; see quizzes/konark/server.ts.
import { json, type Env } from "./http";
import { OLD } from "./version1";
export { EventServer } from "./event";
export { serverQuiz } from "./content";
export type { Env };

/** Everything of version 2 goes through /api: a socket, or a POST with the same content. */
const allowed = (path: string, req: Request) => path === "/api" ? req.method === "POST" || req.method === "GET" && socket(req)
  : OLD[path.slice(5)] === req.method && (path !== "/api/live" || socket(req));
const socket = (req: Request) => req.headers.get("upgrade") === "websocket";

export default {
  async fetch(req, env) {
    const { pathname: path } = new URL(req.url), origin = req.headers.get("origin") || "";
    if (path !== "/api" && !path.startsWith("/api/")) return new Response("Quiz server is running.\n");
    if (!(env.ORIGINS || "").split(",").some(o => o.trim() === origin && origin)) return json({ error: "origin" }, 403);
    const cors = { "access-control-allow-origin": origin, vary: "origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors,
      "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, authorization", "access-control-max-age": "86400" } });
    if (!allowed(path, req)) return json({ error: "not_found" }, 404, cors);
    if (+(req.headers.get("content-length") || 0) > 20000) return json({ error: "too_big" }, 413, cors);
    if (req.method === "POST" && !req.headers.has("content-length")) {      // its size was not told, so it is measured here
      const text = await req.text(); if (text.length > 20000) return json({ error: "too_big" }, 413, cors); req = new Request(req.url, { method: "POST", headers: req.headers, body: text });
    }
    const res = await env.GAME.get(env.GAME.idFromName("quiz")).fetch(req);
    if (res.status === 101) return res;
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
} satisfies ExportedHandler<Env>;
