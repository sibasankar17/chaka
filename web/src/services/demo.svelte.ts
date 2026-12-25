// Demo mode: the same Party that runs on the server, here in memory with sample people. Nothing is saved or sent.
import { keyOf } from "../../../engine/make";
import { Party, Refuse } from "../../../engine/party";
import { FOUR, LETTERS, pick } from "../../../engine/rules";
import type { Do, JoinBody, Joined, MineBody, View } from "../../../engine/protocol";
import { SHAPE, num, quiz } from "../facts";
import type { Backend, Listener, Result } from "./link.svelte";
import { uid } from "./env";

const nothing = () => {}, { people, groups } = quiz.event.sample;
const letters = (blank = 0) => SHAPE.choices.map(n => Math.random() < blank ? "-" : LETTERS[pick(FOUR.slice(0, n))]).join("");

export class Demo implements Backend {
  readonly linked = true;
  private on!: Listener;
  private readonly made = keyOf(quiz) ?? letters();              // made up if the answers are secret: the real key is only on the server
  private readonly party = new Party({ add: nothing, rename: nothing, remove: nothing, clear: nothing, set: nothing }, [], new Map(),
    { choices: SHAPE.choices, groups: ON_GROUPS, places: groups, key: () => this.made, token: uid, random: Math.random });

  constructor() { this.party.open(); for (const name of people.slice(0, 9)) this.sample(name); }
  private sample(name: string): Joined {
    const w = this.party.join({ req: uid(), name, village: ON_GROUPS ? pick(groups) : "", answers: letters(.04), helped: 0 }, Date.now()).entry;
    return { id: w.id, name: w.name };
  }
  private view(): View { return this.party.view(Date.now()); }
  private news(joined?: Joined) { this.on.view(this.view(), joined); }

  start(on: Listener) { this.on = on; this.news(); on.opened(); }
  wake() {} tell() {} refresh() {} take(v: View) { this.on.view(v); }
  async ask<T>(what: Do, data: unknown): Promise<Result<T>> {
    try {
      if (what === "mine") { const { key, ...r } = this.party.mine(data as MineBody); return { ok: (ON_SECRET ? r : { ...r, key }) as T }; }   // made-up answers are never shown as right
      if (what !== "join") return { error: "bad" };
      if (this.party.crossed) this.again();                 // the demo never ends
      const { entry } = this.party.join(data as JoinBody, Date.now()); return { ok: this.party.reply(entry, this.view()) as T };
    } catch (e) { if (e instanceof Refuse) return { error: e.code }; throw e; }
  }

  /* ---------- the organiser's buttons ---------- */
  names() { return this.party.all.map(w => w.name); }
  add() { let n = 1, name = pick(people); const used = new Set(this.party.all.map(w => w.name)); while (used.has(name)) name = `${pick(people)} ${num(++n)}`; this.news(this.sample(name)); }
  spin() { try { if (this.party.state === "open") this.party.close(); this.party.spin(this.party.spins.length); this.news(); } catch { /* no question left */ } }
  reveal() { this.party.close(); this.party.reveal(); this.news(); }
  again() { for (const k of ["spins", "crossed"]) this.party.set(k, null); this.party.set("state", "open"); this.news(); }
}
