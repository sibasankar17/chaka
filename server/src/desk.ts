// The organiser's door: the PIN once, then a random pass, so a browser never has to keep the PIN.
// Only a hash of pass and PIN is stored; a new PIN in Cloudflare ends every pass. Wrong PINs are counted in the database,
// because the object forgets everything else after ten quiet seconds, and a guesser could begin again each time.
import { Refuse, type Party } from "../../engine/party";

const PASS_DAYS = 14, PASSES = 10, WRONG = 10, WAIT = 600000, GUESSERS = 100;
interface Pass { m: string; until: number }
interface Guesser { w: string; n: number; until: number }
const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
const hash = async (s: string) => [...new Uint8Array(await digest(s))].map(b => b.toString(16).padStart(2, "0")).join("");
export const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");

export class Door {
  constructor(private readonly pin: string, private readonly party: Party) {}
  private passes(now: number) { return (JSON.parse(this.party.get("passes") || "[]") as Pass[]).filter(p => p.until > now); }
  private guessers(now: number) { return (JSON.parse(this.party.get("wrong") || "[]") as Guesser[]).filter(g => g.until > now); }
  private keep(list: Pass[]) { this.party.set("passes", JSON.stringify(list)); }

  /** Who is knocking? Gives the mark of a pass, or null for the PIN itself. */
  async check(given: string, ip: string, now: number): Promise<string | null> {
    if (this.pin.length < 8) throw new Refuse("no_pin", 503);
    if (/^s:[0-9a-f]{64}$/.test(given)) {
      const m = await hash(given + "|" + this.pin);
      if (!this.passes(now).some(p => p.m === m)) throw new Refuse("signed_out", 401);
      return m;                                              // also while somebody at the same address is guessing
    }
    const all = this.guessers(now), w = (await hash(ip + "|" + this.pin)).slice(0, 16), n = all.find(g => g.w === w)?.n ?? 0;   // no address is stored
    if (n >= WRONG) throw new Refuse("slow_down", 429);
    const [x, y] = await Promise.all([digest(this.pin), digest(given)]);
    if (!crypto.subtle.timingSafeEqual(x, y)) {
      this.party.set("wrong", JSON.stringify([...all.filter(g => g.w !== w), { w, n: n + 1, until: now + WAIT }].slice(-GUESSERS))); throw new Refuse("wrong_pin", 401);
    }
    return null;
  }
  async signIn(now: number, pass = "s:" + hex(32)) {
    const m = await hash(pass + "|" + this.pin);
    this.keep([...this.passes(now).filter(p => p.m !== m), { m, until: now + PASS_DAYS * 864e5 }].slice(-PASSES));
    return pass;
  }
  /** Without a PIN, only in development (openDesk). The same pass each time, so that opening the page often puts nobody out. */
  async letIn(now: number) { return this.signIn(now, "s:" + await hash("open desk|" + this.pin)); }
  signOut(mark: string | null, all: boolean, now: number) { this.keep(all ? [] : this.passes(now).filter(p => p.m !== mark)); }
}
