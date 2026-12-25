// For the tests of an event: the organiser's commands, players without a page, and a phone that is played by tapping.
import { PORT, Z, at, phone, secrets } from "./kit.mjs";
import { WORDS as W } from "../../quizzes/konark/words.ts";

export { W };
export const GAME = at(process.env.QUIZ_AT || PORT.hooks), API = process.env.API_AT || at(PORT.server), N = 24;
export const { pin: PIN, key: KEY } = secrets();
export const uid = () => crypto.randomUUID();
export const od = n => String(n).replace(/\d/g, c => "୦୧୨୩୪୫୬୭୮୯"[c]);
/** Waits until something is so; it says what it was waiting for. */
export async function until(what, fn, ms = 6000) { for (const end = Date.now() + ms; ;) { const x = await fn(); if (x) return x; if (Date.now() > end) throw new Error("waited in vain for " + what); await Z(40); } }

class Line {
  no = 0; asked = new Map(); view = null; desk = null;
  async call(room = "") {
    this.ws = new WebSocket(API.replace("http", "ws") + "/api" + room, { headers: { origin: GAME } });
    this.ws.onmessage = e => { const d = JSON.parse(e.data); if ("re" in d) { this.asked.get(d.re)?.(d); this.asked.delete(d.re); } else if ("view" in d) this.view = d.view; else if ("patch" in d) this.view = { ...this.view, ...d.patch }; else if ("desk" in d) this.desk = d.desk; };
    await new Promise((done, fail) => { this.ws.onopen = done; this.ws.onerror = () => fail(new Error("no socket")); }); return this;
  }
  ask(what, data = {}) { const id = ++this.no; this.ws.send(JSON.stringify([{ id, do: what, data }])); return new Promise(r => this.asked.set(id, r)); }
}
/** Somebody who plays, but has no page here. */
export class Player extends Line {
  async join(name, village, answers) { const r = await this.ask("join", { req: uid(), round: this.view.round, name, village, answers, helped: 0 }); if (r.error) throw new Error("join: " + r.error); return r.ok; }
  static async here() { const p = await new Player().call(); await until("the view", () => p.view); return p; }
}
/** The organiser: every command says what was seen before, as the page does. */
export class Organiser extends Line {
  pass = "";
  static async here() { const o = await new Organiser().call("?desk"); const r = await o.ask("login", { pass: PIN }); if (r.error) throw new Error("login: " + r.error); o.pass = r.ok.pass; o.desk = r.ok; return o; }
  async do(what, data = {}) {
    if (what !== "desk") await this.do("desk"); const d = this.desk;
    const r = await this.ask(what, { pass: this.pass, seen: { round: d.round, state: d.state, spins: d.spins.length }, ...data }); if (r.error) throw new Error(`${what}: ${r.error}`);
    if (r.ok?.entries) this.desk = r.ok; return this.desk;
  }
  async fresh(places = ["ରାମପୁର", "ଗୋପାଳପୁର", "ନୂଆଗାଁ", "ବଡ଼ଗାଁ", "ପୁରୀ", "କାକଟପୁର", "ଭୁବନେଶ୍ୱର"]) { await this.do("reset", { confirm: "DELETE ALL" }); return this.do("places", { list: places }); }
  spin() { return this.do("spin", { n: this.desk.spins.length }); }
  async entries() { return (await this.do("desk")).entries; }
}

/** A phone at the event. `kept`: what it already remembers. Its line to the server can be cut: `cut.reply` lets a wheel reach the server and
 *  loses the answer, `cut.all` lets nothing through at all; `p.net(true)` brings the signal back. */
export async function guest(name, { path = "/", kept = {}, w = 360, h = 640, ...more } = {}) {
  const p = await phone(null, { name, w, h, ...more }), lines = new Set(); p.cut = { all: false, reply: false }; p.joins = 0; p.errsExpected = false;
  await p.addInitScript(kept => {
    if (!sessionStorage.begun) { sessionStorage.begun = 1; for (const [k, v] of Object.entries(kept)) localStorage.setItem("chaka-" + k, JSON.stringify(v)); }
    // everything the header has said, and when each screen came
    window.said = []; window.came = {}; addEventListener("DOMContentLoaded", () => {
      const seen = () => { const s = document.getElementById("say"); if (s && !s.hidden && said.at(-1) !== s.textContent) said.push(s.textContent);
        for (const id of ["gate", "lobby", "build", "konark", "place", "board", "own", "roll", "who", "sunny", "race", "notice"]) { const e = document.getElementById(id), on = !!e && e.offsetParent !== null || !!e && getComputedStyle(e).position === "fixed" && !e.hidden; if (on && !came[id]) came[id] = Date.now(); else if (!on) came[id] = 0; } };
      new MutationObserver(seen).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] }); seen(); });
  }, kept);
  await p.routeWebSocket(/\/api$/, page => {
    if (p.cut.all) { page.close(); return; }
    const server = page.connectToServer(), end = () => { lines.delete(end); try { server.close(); page.close(); } catch { /* gone */ } }; lines.add(end); let deaf = false;
    page.onMessage(m => { if (p.cut.all) return; if (/"do":"join"/.test(m)) { p.joins++; if (p.cut.reply) { deaf = true; server.send(m); setTimeout(() => p.net(false), 300); return; } } server.send(m); });
    server.onMessage(m => { if (!p.cut.all && !deaf) page.send(m); });
  });
  await p.route(/:8787\/api/, r => { if (/"do":"join"/.test(r.request().postData() ?? "")) p.joins++; return p.cut.all ? r.abort("internetdisconnected") : r.continue(); });
  /** The signal goes, or comes back. */
  p.net = async on => { p.cut.all = !on; if (!on) { p.errsExpected = true; for (const e of [...lines]) e(); } await p.context().setOffline(!on); if (on) p.cut.reply = false; };
  await p.goto(GAME + path); await p.waitForSelector("header"); return p;
}
export const text = (p, s) => p.locator(s).evaluate(e => e.textContent.replace(/\s+/g, " ").trim());
export const on = (p, s, timeout = 6000) => p.locator(s).waitFor({ state: "visible", timeout }).then(() => true, () => false);
export const mine = p => p.evaluate(() => JSON.parse(localStorage.getItem("chaka-mine") || "[]")), kept = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem("chaka-" + k)), k);

/** Through the entrance. Its button never stands still, so nobody waits for that. */
export async function enter(p) { await p.tap("#enter", { force: true }); await p.locator("#gate").waitFor({ state: "hidden", timeout: 9000 }); }
/** Name and village in the lobby. */
export async function say(p, name, village) { await p.fill("#lvill", village); await p.fill("#lname", name); await p.tap("#lobjoin"); }

/** Plays the questions that are still open, by tapping, until the wheel is full. */
export async function play(p, answers, { upTo = N } = {}) {
  const state = () => p.evaluate(() => { const on = id => { const e = document.getElementById(id); return !!e && !e.hidden && e.offsetParent !== null || !!e && !e.hidden && getComputedStyle(e).position === "fixed"; };
    return { build: on("build"), half: on("half"), ready: on("ready"), keep: !!document.querySelector("#next.call"), wait: !!document.querySelector("#opts.wait"), q: [...document.getElementById("qn").textContent].reduce((n, c) => n * 10 + "୦୧୨୩୪୫୬୭୮୯".indexOf(c), 0) - 1, chosen: !!document.querySelector("#opts .on"), story: !!document.querySelector("#leaf.on") }; });
  const done = new Set(); let idle = Date.now(), last = "";
  for (;;) {
    const s = await state(), now = JSON.stringify(s); if (now !== last) { last = now; idle = Date.now(); } if (Date.now() - idle > 30000) throw new Error("the game stands still: " + now);
    if (s.ready || !s.build) return done.size;
    if (s.half) { await Z(600); await p.touchscreen.tap(180, 560); await Z(200); continue; }
    if (s.keep) { await p.tap("#next"); await Z(150); continue; }
    if (!s.wait && !s.chosen && s.q >= 0) {
      if (done.size >= upTo) return done.size;
      await p.tap(`#opts [data-a="${"ABCD".indexOf(answers[s.q])}"]`); done.add(s.q); await Z(120); continue;
    }
    if (s.chosen && s.story) { await p.tap("#next"); await Z(400); continue; }              // the story of a second chance: asked to stay once, then it lets go
    await Z(100);
  }
}
