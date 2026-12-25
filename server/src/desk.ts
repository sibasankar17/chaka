// The organiser's door: the PIN once, then a random pass, so a browser never has to keep the PIN.
// Only a hash of pass and PIN is stored; a new PIN in Cloudflare ends every pass.
import { Refuse, type Party } from "../../engine/party";
import type { Limiter } from "./limit";

const PASS_DAYS = 14, PASSES = 10;
interface Pass { m: string; until: number }
const digest = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
const hash = async (s: string) => [...new Uint8Array(await digest(s))].map(b => b.toString(16).padStart(2, "0")).join("");
export const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");

export class Door {
  constructor(private readonly pin: string, private readonly party: Party, private readonly limit: Limiter) {}
  private passes(now: number) { return (JSON.parse(this.party.get("passes") || "[]") as Pass[]).filter(p => p.until > now); }
  private keep(list: Pass[]) { this.party.set("passes", JSON.stringify(list)); }

  /** Who is knocking? Gives the mark of a pass, or null for the PIN itself. */
  async check(given: string, ip: string, now: number): Promise<string | null> {
    if (this.pin.length < 8) throw new Refuse("no_pin", 503);
    const lock = "pin:" + ip;
    if (this.limit.over(lock, 10)) throw new Refuse("slow_down", 429);
    if (/^s:[0-9a-f]{64}$/.test(given)) {
      const m = await hash(given + "|" + this.pin);
      if (!this.passes(now).some(p => p.m === m)) throw new Refuse("signed_out", 401);
      return m;
    }
    const [x, y] = await Promise.all([digest(this.pin), digest(given)]);
    if (!crypto.subtle.timingSafeEqual(x, y)) { this.limit.hit(lock, 1e9, 600000); throw new Refuse("wrong_pin", 401); }
    return null;
  }
  async signIn(now: number) {
    const pass = "s:" + hex(32), m = await hash(pass + "|" + this.pin);
    this.keep([...this.passes(now), { m, until: now + PASS_DAYS * 864e5 }].slice(-PASSES));
    return pass;
  }
  signOut(mark: string | null, all: boolean, now: number) { this.keep(all ? [] : this.passes(now).filter(p => p.m !== mark)); }
}
