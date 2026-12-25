import type { EventServer } from "./event";

/** ANSWER_KEY (one letter per question, only for a quiz with secret answers) and ADMIN_TOTP (the setup key of the organiser's authenticator app, from `npm run quiz -- totp`) are
 *  secrets, set only in the Cloudflare dashboard. OPEN_DESK=1 is only for a server in development: its organiser page is signed in at once. */
export interface Env { GAME: DurableObjectNamespace<EventServer>; ORIGINS?: string; ANSWER_KEY?: string; ADMIN_TOTP?: string; OPEN_DESK?: string }

/** Only "1", and only if the request came to an address of one's own network: a server deployed on Cloudflare is never reached by one. */
export const openDesk = (env: Env, url: URL) => env.OPEN_DESK === "1" && /^(localhost|(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d+){2,3})$/.test(url.hostname);

export const json = (data: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...more },
});
