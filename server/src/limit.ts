import { Refuse } from "../../engine/party";

/** A whole venue can share one address, so the limits only stop floods. */
export class Limiter {
  private readonly hits = new Map<string, { n: number; until: number }>();
  hit(key: string, max: number, ms: number) {
    const now = Date.now(), h = this.hits.get(key);
    if (this.hits.size > 5000) this.hits.clear();
    if (!h || h.until < now) { this.hits.set(key, { n: 1, until: now + ms }); return; }
    if (++h.n > max) throw new Refuse("slow_down", 429);
  }
  over(key: string, max: number) { const h = this.hits.get(key); return !!h && h.until > Date.now() && h.n >= max; }
}
