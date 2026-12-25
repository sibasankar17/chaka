// The Worker in front: lets in only real requests from the game's own pages, so that nothing else costs anything further in.
import { json, type Env } from "./http";
export { Game } from "./game";

const ROUTES: Record<string, string> = { live: "GET", state: "GET", join: "POST", mine: "POST", admin: "POST" };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin") || "";
    if (!url.pathname.startsWith("/api/")) return new Response("Chaka quiz server is running.\n");
    if (!(env.ORIGINS || "").split(",").some(o => o.trim() === origin && origin)) return json({ error: "origin" }, 403);
    const cors = { "access-control-allow-origin": origin, vary: "origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors,
      "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, authorization", "access-control-max-age": "86400" } });
    const path = url.pathname.slice(5), live = path === "live";
    if (ROUTES[path] !== req.method || live && req.headers.get("upgrade") !== "websocket") return json({ error: "not_found" }, 404, cors);
    if (+(req.headers.get("content-length") || 0) > 20000) return json({ error: "too_big" }, 413, cors);
    const res = await env.GAME.get(env.GAME.idFromName("quiz")).fetch(req);
    if (res.status === 101) return res;
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
} satisfies ExportedHandler<Env>;
