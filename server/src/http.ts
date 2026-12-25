import type { EventServer } from "./event";

/** ANSWER_KEY (one letter per question, only for a quiz with secret answers) and ADMIN_PIN (8 or more characters) are
 *  secrets, set only in the Cloudflare dashboard. */
export interface Env { GAME: DurableObjectNamespace<EventServer>; ORIGINS?: string; ANSWER_KEY?: string; ADMIN_PIN?: string }

export const json = (data: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...more },
});
