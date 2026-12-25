// Demo mode: the same Party that runs on the server, here in memory with sample people. Nothing is saved or sent.
import { DEMO_PEOPLE, DEMO_VILLAGES } from "../../../data/names";
import { Party, Refuse } from "../../../engine/party";
import { FOUR, LETTERS, N, pick } from "../../../engine/rules";
import type { JoinBody, Joined, MineBody, View } from "../../../engine/protocol";
import type { Backend, Listener, Result } from "./link.svelte";
import { uid } from "./env";

const nothing = () => {};
const letters = (blank = 0) => Array.from({ length: N }, () => Math.random() < blank ? "-" : LETTERS[pick(FOUR)]).join("");

export class Demo implements Backend {
  readonly linked = true;
  private on!: Listener;
  private readonly made = letters();              // made up: the real key is only on the server
  private readonly party = new Party({ add: nothing, rename: nothing, remove: nothing, clear: nothing, set: nothing }, [], new Map(),
    { key: () => this.made, villages: DEMO_VILLAGES, token: uid, random: Math.random });

  constructor() { this.party.open(); for (const name of DEMO_PEOPLE.slice(0, 9)) this.sample(name); }
  private sample(name: string): Joined {
    const w = this.party.join({ req: uid(), src: "phone", name, village: pick(DEMO_VILLAGES), answers: letters(.04), helped: 0 }, Date.now()).wheel;
    return { id: w.id, name: w.name };
  }
  private view(): View { return this.party.view(Date.now()); }
  private tell(joined?: Joined) { this.on.view(this.view(), joined); }

  start(on: Listener) { this.on = on; this.tell(); on.opened(); }
  wake() {} say() {}
  async state() { return this.view(); }
  async call<T>(path: "join" | "mine", body: object): Promise<Result<T>> {
    try {
      if (path === "mine") { const { key: _, ...r } = this.party.mine(body as MineBody); return { ok: r as T }; }   // made-up answers are never shown as right
      const { wheel } = this.party.join(body as JoinBody, Date.now()); return { ok: this.party.reply(wheel, this.view()) as T };
    } catch (e) { if (e instanceof Refuse) return { error: e.code }; throw e; }
  }

  /* ---------- the organiser's buttons ---------- */
  add() { let n = 1, name = pick(DEMO_PEOPLE); const used = new Set(this.party.wheels.map(w => w.name)); while (used.has(name)) name = `${pick(DEMO_PEOPLE)} ${++n}`; this.tell(this.sample(name)); }
  close() { this.party.close(); this.tell(); }
  spin() { try { this.party.spin(this.party.spins.length); this.tell(); } catch { /* no spoke left */ } }
  reveal() { this.party.reveal(); this.tell(); }
  again() { this.party.set("spins", null); this.party.set("state", "open"); this.tell(); }
}
