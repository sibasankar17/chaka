// The organiser's end of the line: what the server says, this browser's pass, and the commands behind the buttons.
// A command is never kept and never repeated by itself (CMD-5): the page says that it did not work, and shows how things stand.
import type { Desk, Do, Seen } from "../../../engine/protocol";
import { LIMITS } from "../../../engine/rules";
import { quiz } from "../facts";
import { SERVER } from "../services/env";
import { Link } from "../services/link.svelte";

const PASS = quiz.storage + "organiser", ARMED = 5000, WITHOUT_SOCKET = 5000, SILENCE = 30000, SHOWN = 6000;
const SAY: Record<string, string> = {
  wrong_code: "That code is not right, or it is an old one. Each code works only once: wait for the next one in the app.", signed_out: "Please sign in again.",
  slow_down: "Too many wrong codes. Wait up to an hour. Whoever is signed in stays signed in.",
  no_secret: "ADMIN_TOTP is missing in Cloudflare, or is not a proper setup key. Make one with: npm run quiz -- totp", bad_time: "That time has already passed, or is too far away.",
  cannot_count: "The countdown works only before the quiz opens.", not_closed: "Close the quiz first.",
  stale: "Something has changed in the meantime, so nothing was done. Look again, then tap once more.",
  already_spun: "The page was out of date. Look again, then try once more.", enough: "That was the last spin.", empty: "There is nothing to spin for yet.",
  spun: `${ON_DRAW ? "Something has been drawn or the winners were shown" : "The winners were shown"}, so the quiz cannot open again. Reset it to play again.`,
  not_found: "That is already gone.", bad_name: `Write a name${ON_GROUPS ? " and a village" : ""}, up to ${LIMITS.name} letters${ON_GROUPS ? " each" : ""}.`,
  name_used: `That name is already there${ON_GROUPS ? " for that village" : ""}.`, bad_text: `Write a message of up to ${LIMITS.note} letters.`,
  full: "Too many screens are open. Close one and try again.",
};
const read = () => { try { return localStorage.getItem(PASS) || ""; } catch { return ""; } };

export interface Editing { title: string; name: string | null; village: string; which: { id: string } | { from: string }; seen: Seen }

class Line {
  data = $state.raw<Desk | null>(null);
  pass = $state(read());
  /** The one line of news at the bottom. */
  message = $state("");
  /** The button that waits for its second tap. */
  armed = $state.raw<{ what: string; ask: string; seen: Seen; timer: number } | null>(null);
  editing = $state.raw<Editing | null>(null);
  /** The last try brought no answer: what is shown may be old. */
  lost = $state(false);
  private skew = 0; private held: Desk | null = null; private silence = 0; private heard = 0; private asking = false;
  private readonly link = new Link("?desk");

  start() {
    if (!SERVER) return;
    // a server in development sends a pass with its first news, so nobody has to type a code there
    this.link.start({ view: () => {}, note: () => {}, opened: () => void this.look(), desk: news => { const { pass, ...d } = news as Desk; if (pass) this.keep(pass); this.take(d, true); } });
    // news comes over the socket; only a phone that has none asks for it. A long silence can mean that nothing happens, that the
    // line is dead, or that somebody signed out everywhere: then it asks too
    setInterval(async () => {
      if (this.asking || document.hidden || this.link.linked && Date.now() - this.heard < SILENCE) return;
      this.asking = true; await this.look(); this.asking = false;
    }, WITHOUT_SOCKET);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && this.link.linked) void this.look(); });
  }
  /** The server's clock. */
  now() { return Date.now() + this.skew; }
  /** What this page shows: it goes with every command, and the server refuses the command if it is no longer so. */
  get seen(): Seen { const d = this.data!; return { round: d.round, state: d.state, spins: d.spins.length }; }

  say(text: string) { clearTimeout(this.silence); this.message = text; if (text) this.silence = window.setTimeout(() => { this.message = ""; }, SHOWN); }
  private keep(pass: string) { this.pass = pass; try { if (pass) localStorage.setItem(PASS, pass); else localStorage.removeItem(PASS); } catch { /* private window */ } }
  private leave() { this.disarm(); this.keep(""); this.data = this.held = this.editing = null; }

  private take(d: Desk, news = false) {
    if (!this.pass) return; this.heard = Date.now(); if (this.data && d.now < this.data.now) return;
    if (news && this.armed) { this.held = d; return; }                      // nothing moves under the finger before a second tap
    this.held = null; this.data = d; this.skew = d.now - Date.now(); this.lost = false;
  }
  /** Looks how things stand, without disturbing a message or a button. */
  look() { return this.pass ? this.send("desk", {}, true) : Promise.resolve(false); }
  private async send(what: Do, more: object, quiet = false): Promise<boolean> {
    if (!quiet) this.say(""); const used = this.pass;
    const r = await this.link.ask<Desk & { bye?: true }>(what, { ...more, pass: used });
    if (r.ok) {
      const { pass, bye, ...d } = r.ok; if (bye) return true;
      if (pass) this.keep(pass); this.take(d, quiet); return true;
    }
    const code = r.error ?? r.why; if (code === "signed_out" && used !== this.pass) return false;      // that was an older pass
    this.lost = !code;
    if (code === "signed_out") this.leave();
    if (!quiet || code === "signed_out") this.say(code ? SAY[code] ?? `Something went wrong (${code}).` : "No connection to the quiz server. Look again before you try once more.");
    if (code === "stale") void this.look();
    if (!code && this.link.linked) this.link.drop();                        // a line that no longer answers is made anew
    return false;
  }
  act(what: Do, more: object = {}, seen = this.seen) { return this.send(what, { ...more, seen }); }

  async signIn(code: string) {
    if (!SERVER) { this.say("The quiz server is not connected yet."); return false; }
    return this.send("login", { code });
  }
  /** This browser forgets its pass even if the server cannot be told. */
  async signOut() { await this.send("logout", {}); this.leave(); this.say("Signed out."); }
  async signOutAll() { if (await this.send("logout", { all: true })) { this.leave(); this.say("Signed out on every phone and computer."); } }

  /** Whatever people will notice needs a second tap. The command belongs to what was shown at the first one. */
  twice(what: string, go: (seen: Seen) => unknown, ask = "Tap again to confirm") {
    const a = this.armed, seen = this.seen; this.disarm(); if (a?.what === what) { go(a.seen); return; }
    this.armed = { what, ask, seen, timer: window.setTimeout(() => this.disarm(), ARMED) };
  }
  disarm() { if (!this.armed) return; clearTimeout(this.armed.timer); this.armed = null; if (this.held) this.take(this.held); }
  is(what: string) { return this.armed?.what === what; }
  label(what: string, text: string) { return this.is(what) ? this.armed!.ask : text; }
}
export const line = new Line();

/* ---------- small words ---------- */
/** The quiz's own words for an entry and the draw. */
export const T = quiz.event.terms, Up = (s: string) => s[0].toUpperCase() + s.slice(1);
export const entries = (n: number) => `${n} ${n === 1 ? T.one : T.many}`;
const zone = quiz.event.zone;
/** A moment as the quiz's own country reads it. */
export const when = (t: number) => new Date(zone === null ? t : t + zone * 60000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true, ...(zone !== null && { timeZone: "UTC" }) });
/** The other way round: what was picked in a date field. NaN if nothing was picked. */
export const moment = (field: string) => zone === null ? new Date(field).getTime() : Date.parse(field + "Z") - zone * 60000;
