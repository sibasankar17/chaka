// The organiser's door: a code from an authenticator app once, then a random pass for 14 days.
// Only a hash of pass and secret is stored; a new secret in Cloudflare ends every pass. The last code that was used and the wrong tries are kept
// in the database, because the object forgets everything else after ten quiet seconds, and a guesser could begin again each time.
import { Refuse, type Party } from "../../engine/party";
import { secretOf, stepOf } from "./totp";

const PASS_DAYS = 14, PASSES = 10;
/** Six digits are few. So wrong codes are counted for each address and, because an attacker has many, for all of them together: at 20 an hour a guesser
 *  needs more than a year for an even chance. Whoever is signed in already never notices such a lock. */
const ONE = { most: 5, ms: 600000 }, ALL = { most: 20, ms: 3600000 }, EVERYBODY = "*";
interface Pass { m: string; until: number }
interface Guesser { w: string; n: number; until: number }
const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
const hash = async (s: string) => [...new Uint8Array(await digest(s))].map(b => b.toString(16).padStart(2, "0")).join("");
export const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");

export class Door {
  private readonly bytes: ReturnType<typeof secretOf>;
  constructor(private readonly text: string, private readonly party: Party) { this.bytes = secretOf(text); }
  /** Without a proper secret nobody comes in, whatever they bring. */
  private secret() { if (!this.bytes) throw new Refuse("no_secret", 503); return this.bytes; }
  private passes(now: number) { return (JSON.parse(this.party.get("passes") || "[]") as Pass[]).filter(p => p.until > now); }
  private guessers(now: number) { return (JSON.parse(this.party.get("wrong") || "[]") as Guesser[]).filter(g => g.until > now); }
  private keep(list: Pass[]) { this.party.set("passes", JSON.stringify(list)); }
  private mark(pass: string) { return hash(pass + "|" + this.text); }

  /** Every command brings the pass. Gives its mark. Not counted: nobody guesses 256 bits. */
  async check(pass: string, now: number): Promise<string> {
    this.secret(); const m = await this.mark(pass);
    if (!/^s:[0-9a-f]{64}$/.test(pass) || !this.passes(now).some(p => p.m === m)) throw new Refuse("signed_out", 401);
    return m;
  }
  /** A code is good once. Gives a new pass. */
  async signIn(code: string, ip: string, now: number) {
    const secret = this.secret(), all = this.guessers(now), w = (await hash(ip + "|" + this.text)).slice(0, 16);      // no address is stored
    const tries = (who: string) => all.find(g => g.w === who)?.n ?? 0; if (tries(w) >= ONE.most || tries(EVERYBODY) >= ALL.most) throw new Refuse("slow_down", 429);
    const step = await stepOf(secret, code, now, +(this.party.get("step") || 0));
    if (!step) {
      for (const [who, { ms }] of [[w, ONE], [EVERYBODY, ALL]] as const) { const g = all.find(g => g.w === who); if (g) g.n++; else all.push({ w: who, n: 1, until: now + ms }); }
      this.party.set("wrong", JSON.stringify(all)); throw new Refuse("wrong_code", 401);
    }
    this.party.set("step", String(step)); return this.letIn("s:" + hex(32), now);
  }
  private async letIn(pass: string, now: number) {
    const m = await this.mark(pass); this.keep([...this.passes(now).filter(p => p.m !== m), { m, until: now + PASS_DAYS * 864e5 }].slice(-PASSES)); return pass;
  }
  /** Without a code, only in development (openDesk). The same pass each time, so that opening the page often puts nobody out. */
  async open(now: number) { return this.letIn("s:" + await hash("open desk|" + this.text), now); }
  signOut(mark: string, all: boolean, now: number) { this.keep(all ? [] : this.passes(now).filter(p => p.m !== mark)); }
}
