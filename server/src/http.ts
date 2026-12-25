import type { Game } from "./game";

/** ANSWER_KEY (24 letters) and ADMIN_PIN (8 or more characters) are secrets, set only in the Cloudflare dashboard. */
export interface Env { GAME: DurableObjectNamespace<Game>; ORIGINS?: string; ANSWER_KEY?: string; ADMIN_PIN?: string }

export const json = (data: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...more },
});
