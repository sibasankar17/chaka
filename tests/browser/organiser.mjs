// The organiser's page by itself, against the test server: ORG-1 to 10, stale, CMD-5 and CMD-6. NEED="server hooks".
// Players are plain sockets here; what a player's phone shows is in tests/v1/org.mjs. ORG_AT, API_AT: other addresses.
import { readFileSync } from "node:fs";
import { PORT, Z, at, end, ok, part, phone, pic, secrets } from "./kit.mjs";
import { codeAt, secretOf, stepAt } from "../../server/src/totp.ts";

const { totp: SECRET } = secrets(), OR = process.env.ORG_AT || at(PORT.hooks), API = process.env.API_AT || at(PORT.server), LONG = 45000;
const uid = () => crypto.randomUUID();

/* ---------- people ---------- */
class Player {
  no = 0; asked = new Map(); notes = []; view = null;
  static async call() {
    const p = new Player(); p.ws = new WebSocket(API.replace("http", "ws") + "/api", { headers: { origin: OR } });
    p.ws.onmessage = e => { const d = JSON.parse(e.data); if ("re" in d) p.asked.get(d.re)?.(d); else if ("view" in d) p.view = d.view; else if ("patch" in d) p.view = { ...p.view, ...d.patch }; else if ("note" in d) p.notes.push(d.note); };
    await new Promise((done, fail) => { p.ws.onopen = done; p.ws.onerror = () => fail(new Error("a player gets no socket")); }); while (!p.view) await Z(20); return p;
  }
  ask(what, data) { const id = ++this.no; this.ws.send(JSON.stringify([{ id, do: what, data }])); return new Promise(r => this.asked.set(id, r)); }
  tell(what, data) { this.ws.send(JSON.stringify([{ id: ++this.no, do: what, data }])); }
  begin() { this.tell("firsts", { round: this.view.round, run: uid(), firsts: "A" + "-".repeat(23) }); }
  async join(name, village, answers = "ABCD".repeat(6)) { const r = await this.ask("join", { req: uid(), round: this.view.round, name, village, answers, helped: 0 }); if (r.error) throw new Error("join: " + r.error); return r.ok; }
}

/** Waits until something is so in the page. */
const so = async (name, p, fn, arg, timeout = 4000) => { let good = true; await p.waitForFunction(fn, arg, { timeout }).catch(() => { good = false; });
  return ok(name, good, good ? "" : await p.evaluate(() => JSON.stringify([window.data && { ...data, entries: data.entries.length, places: data.places.length }, document.getElementById("hint")?.textContent, document.getElementById("msg")?.textContent]))); };
const says = (name, p, text, timeout) => so(name, p, t => !document.getElementById("msg").hidden && document.getElementById("msg").textContent.includes(t), text, timeout);
const hints = (name, p, text, timeout) => so(name, p, t => document.getElementById("hint").textContent.includes(t), text, timeout);
const tab = (p, t) => p.click(`[data-to="${t}"]`), twice = async (p, s) => { await p.click(s); await p.click(s); };
/** The one big button. */
const big = (name, p, s, timeout) => so(name, p, s => { const l = [...document.querySelectorAll(".acts .go")].filter(b => !b.hidden); return l.length === 1 && l[0].matches(s); }, s, timeout);

/** The test server lets in without a code (OPEN_DESK), each time the page is opened. */
async function signIn(p) { await p.goto(OR + "/organiser.html"); await p.locator("#desk").waitFor(); return p; }
const p = await phone(null, { name: "organiser" }); let other = null;
const second = async () => signIn(other ??= await phone(null, { name: "second" }));
/** A new round, whatever the part before left behind. */
async function fresh(open = false) {
  await signIn(p); await twice(p, "#reset"); await p.waitForFunction(() => data.state === "waiting" && !data.count && !data.start);
  if (open) { await twice(p, '[data-do="open"]'); await p.waitForFunction(() => data.state === "open"); }
}

await part("sign-in", async () => {
  await signIn(p); await tab(p, "more"); await p.click("#out"); await p.locator("#code").waitFor(); const now = await codeAt(secretOf(SECRET), stepAt(Date.now())), wrong = String((+now + 500000) % 1000000).padStart(6, "0");
  await p.fill("#code", wrong); await says("ORG-1 a wrong code is refused, sent with its sixth digit", p, "not right"); ok("and the field is empty again", await p.inputValue("#code") === ""); await pic(p, "login");
  await p.fill("#code", now); await p.locator("#desk").waitFor(); ok("ORG-1 the right code lets in", true); await tab(p, "more"); await p.click("#out"); await p.fill("#code", now); await says("ORG-1 the same code works only once", p, "only once");
  await signIn(p); await fresh(); const q = await second(), kept = await p.evaluate(() => JSON.stringify(localStorage));
  ok("ORG-1 CMD-6 only a random pass is kept, never the code", !kept.includes(now) && /organiser":"s:[0-9a-f]{64}"/.test(kept)); await p.reload(); await p.locator("#desk").waitFor(); ok("ORG-1 still signed in after a refresh", true);
  await tab(p, "more"); await p.click("#outall"); await Z(500); ok("ORG-3 one tap signs nobody out", await p.locator("#desk").isVisible() && (await p.locator("#outall").textContent()).includes("again")); await p.click("#outall"); await says("ORG-1 signed out everywhere", p, "Signed out on every");
  ok("the pass is forgotten", await p.evaluate(() => !JSON.stringify(localStorage).includes("s:"))); await tab(q, "entries");
  await so("ORG-1 the other phone is at the door again by itself", q, () => !!document.getElementById("login"), null, LONG); await says("and says why", q, "sign in again"); await signIn(q); await signIn(p);
  await tab(p, "more"); await p.click("#out"); await says("one signs out", p, "Signed out."); await Z(300); await q.reload(); await q.locator("#desk").waitFor(); ok("the other one stays signed in", true); await signIn(p);
});

await part("steps", async () => {
  await fresh(); await big("ORG-2 waiting: open", p, '[data-do="open"]'); await hints("ORG-2 or the countdown", p, "start the countdown or open"); await pic(p, "run-waiting");
  await p.click('[data-min="1"]'); await so("countdown runs", p, () => data.start && /opens by itself in 00:00:5\d/.test(document.getElementById("cdnow").textContent)); await hints("and the hint says so", p, "countdown is running"); await pic(p, "run-countdown");
  await p.click("#cdstop"); await Z(300); ok("ORG-3 one tap does not stop it", await p.evaluate(() => !!data.start)); await p.click("#cdstop"); await so("two taps do", p, () => !data.start && document.getElementById("cdstop").hidden);
  await p.click("#cdgo"); await says("no day picked", p, "Pick the day"); await p.fill("#cdat", "2020-01-01T10:00"); await p.click("#cdgo"); await says("a time that has passed is refused", p, "already passed");
  const day = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10); await p.fill("#cdat", day + "T10:30"); await p.click("#cdgo"); await so("a picked time is read in the quiz's own country, whatever the phone's zone", p, t => data.start === t, Date.parse(day + "T10:30Z") - 330 * 60000); await so("and shown so", p, () => /1 d |2 d /.test(document.getElementById("cdnow").textContent) && document.getElementById("cdnow").textContent.includes("10:30 am"));
  const a = await Player.call(), b = await Player.call(); a.tell("lamp", { name: "Asha", village: "Puri" }); await so("ORG-4 phones and lobby", p, () => data.screens === 2 && data.lobby === 1 && /0wheels2phones1in the lobby0drawn/.test(document.getElementById("facts").textContent), null, 7000);
  await p.click('[data-do="open"]'); await Z(400); ok("ORG-3 one tap does not open", await p.evaluate(() => data.state === "waiting")); await p.click('[data-do="open"]'); await so("two taps open", p, () => data.state === "open"); await big("ORG-2 open: close", p, '[data-do="close"]'); await a.join("Asha", "Puri"); await b.join("Bina", "Puri", "BBBB" + "-".repeat(20));
  await p.click('[data-do="close"]'); await Z(700); ok("ORG-3 one tap does not close", await p.evaluate(() => data.state === "open") && (await p.locator('[data-do="close"]').textContent()).includes("again")); await pic(p, "run-sure"); await so("the button calms down after 5 seconds", p, () => document.querySelector('[data-do="close"]').textContent === "Close the quiz", null, 6500);
  await twice(p, '[data-do="close"]'); await so("two taps close", p, () => data.state === "closed" && data.count === 2); await big("ORG-2 closed: spin", p, "#spin"); await hints("ORG-2 about five", p, "(0 of about 5)");
  await p.click("#spin"); await so("spun, and locked while it turns", p, () => data.spins.length === 1 && document.getElementById("spin").disabled); await says("where it lands", p, "it will land on"); await pic(p, "run-spun");
  await so("free again when it has stopped", p, () => !document.getElementById("spin").disabled, null, 10000); await p.click("#unspin"); await Z(300); ok("ORG-3 one tap does not take back a spin", await p.evaluate(() => data.spins.length === 1)); await p.click("#unspin"); await so("two do", p, () => data.spins.length === 0);
  const pass = await p.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith("organiser"))[1]); await a.ask("desk", { pass });
  for (let n = 0; n < 5; n++) { const seen = await a.ask("desk", { pass }), d = seen.ok, r = await a.ask("spin", { pass, n, seen: { round: d.round, state: d.state, spins: n } }); if (r.error) throw new Error("spin: " + r.error); }
  await big("ORG-2 after five spins: reveal", p, '[data-do="reveal"]', 9000); await hints("and it says so", p, "Next: reveal"); await twice(p, '[data-do="reveal"]'); await so("two taps reveal", p, () => data.state === "revealed" && document.getElementById("spin").hidden); await hints("finished", p, "Finished."); await pic(p, "run-revealed");
  await twice(p, '[data-do="close"]'); await so("after a tie it can be closed again", p, () => data.state === "closed" && !document.getElementById("spin").hidden); await b.ws.close(); await a.ws.close();
});

await part("no-key", async () => {
  const c = await phone(null, { name: "nokey" }); await c.routeWebSocket(/\/api/, w => { const s = w.connectToServer(); w.onMessage(m => s.send(m)); s.onMessage(m => w.send(String(m).replaceAll('"key":true', '"key":false'))); });
  await fresh(); ok("ORG-4 no warning while there is a key", !(await p.locator("#hint").textContent()).includes("key")); await signIn(c); await hints("ORG-4 warns when no key is set", c, "No answer key is set");
});

await part("started", async () => {
  await fresh(true); const l = await Promise.all([1, 2, 3, 4, 5].map(() => Player.call())); l[0].begin(); await Z(300); await twice(p, '[data-do="close"]');
  await hints("ORG-10 one had started, no wheel is here", p, "About 1 person has started but not sent a wheel"); await hints("and it waits instead of starting over", p, "No wheel has come in"); ok("still closed", await p.evaluate(() => data.state === "closed"));
  await twice(p, '[data-do="open"]'); await p.waitForFunction(() => data.state === "open"); for (const x of l.slice(1)) x.begin(); await l[0].join("One", "Puri"); await l[1].join("Two", "Puri"); await twice(p, '[data-do="close"]');
  await hints("ORG-10 five started, two sent", p, "About 3 people have started but not sent a wheel"); await hints("the next step stays in sight", p, "Next: spin"); await pic(p, "started"); await l[2].join("Three", "Puri"); await hints("a late wheel is taken off", p, "About 2 people", 7000);
  await l[3].join("Four", "Puri"); await hints("one is missing", p, "About 1 person has", 7000); await p.click("#spin"); await p.waitForFunction(() => data.spins.length === 1); await Z(200); ok("ORG-10 nothing about it once a spin was seen", !(await p.locator("#hint").textContent()).includes("About")); for (const x of l) x.ws.close();
});

await part("stale", async () => {
  await fresh(true); const q = await second(), a = await Player.call(); await a.join("Asha", "Puri"); await a.join("Bina", "Puri", "DCBA".repeat(6));
  await p.click('[data-do="close"]'); await twice(q, '[data-do="close"]'); await q.waitForFunction(() => data.state === "closed"); await p.click('[data-do="close"]');
  await says("stale: the second tap belongs to an earlier moment", p, "nothing was done"); await so("and the page shows how things stand", p, () => data.state === "closed" && document.getElementById("now").textContent.startsWith("Closed")); await pic(p, "stale");
  await p.waitForFunction(() => data.count === 2); await q.waitForFunction(() => data.count === 2); await Promise.all([p.click("#spin"), q.click("#spin")]); await Z(900);
  const spins = await Promise.all([p, q].map(x => x.evaluate(() => data.spins.length))), told = await Promise.all([p, q].map(x => x.locator("#msg").textContent()));
  ok("stale: two press Spin at the same moment, it turns once", spins.every(n => n === 1), JSON.stringify(spins)); ok("one hears where it lands, the other that nothing was done", told.filter(t => t.includes("will land")).length === 1 && told.filter(t => t.includes("nothing was done")).length === 1, JSON.stringify(told));
  await q.click("#reset"); await so("the other button is free again", p, () => !document.getElementById("spin").disabled, null, 10000); await Z(400); await q.waitForFunction(() => !document.querySelector(".sure"), null, { timeout: 6000 }); await q.click("#reset"); await p.click("#spin"); await p.waitForFunction(() => data.spins.length === 2); await q.click("#reset"); await says("stale: a reset after somebody else's spin", q, "nothing was done"); ok("nothing is deleted", await p.evaluate(() => data.count === 2));
  await so("the refused one has caught up", q, () => data.spins.length === 2);
  // numbers start again with each round: an old page must not change somebody new
  await tab(q, "entries"); await q.locator("#rows [data-e]").first().click(); await q.fill("#ename", "Wrong person"); await fresh(true); while (a.view.state !== "open") await Z(50); await a.join("Chitra", "Puri"); await a.join("Deba", "Puri"); await q.click('#editform [value="ok"]');
  await says("stale: an edit from the round before", q, "nothing was done"); await so("nobody new is renamed", q, () => data.count === 2 && data.entries.every(e => e.name !== "Wrong person")); a.ws.close();
});

await part("villages", async () => {
  await fresh(true); const a = await Player.call(); await tab(p, "places"); await p.fill("#places", "Puri\nKonark\n\n  puri \n" + Array.from({ length: 103 }, (_, i) => "Place " + i).join("\n")); await p.click("#placeform > button");
  await says("ORG-6 saved", p, "Saved. "); await so("ORG-6 up to 100, doubles out", p, () => data.places.length === 100 && data.places[2] === "Place 0" && data.places[99] === "Place 97"); await p.fill("#places", "Puri\nKonark"); await p.click("#placeform > button"); await so("two are left, in order", p, () => data.places.join() === "Puri,Konark"); while (a.view.places.length !== 2) await Z(50); ok("ORG-6 the phones have them", a.view.places.join() === "Puri,Konark");
  await p.locator("#places").pressSequentially("\nHalf wri"); await a.join("Asha", "Puri"); await a.join("Bina", "Poori"); await a.join("Chitra", "Poori"); await so("news comes in", p, () => data.count === 3, null, 7000); ok("what is being written stays", (await p.inputValue("#places")).endsWith("Half wri")); await pic(p, "villages");
  await p.locator('#typed [data-v="Poori"]').click(); ok("only the village is asked", !await p.locator("#ename").isVisible() && await p.inputValue("#evill") === "Poori"); await pic(p, "rename"); await p.fill("#evill", "Puri"); await p.click('#editform [value="ok"]'); await says("renamed", p, "Saved."); await so("ORG-6 one village on all its wheels", p, () => data.typed.length === 1 && data.typed[0].v === "Puri" && data.typed[0].n === 3);
  await p.locator("#typed button").first().click(); await p.fill("#evill", "Nothing"); await p.click("#ecancel"); await Z(400); ok("Cancel changes nothing", await p.evaluate(() => data.typed[0].v === "Puri")); a.ws.close();
});

await part("wheels", async () => {
  await fresh(true); const a = await Player.call(); await tab(p, "entries"); ok("nobody yet", (await p.locator("#rows").textContent()).includes("No wheels yet")); await a.join("Asha", "Puri"); await a.join("=1+1", 'Kon"ark', "ABCD".repeat(5) + "----"); await a.join("Bina", "Konark"); await so("they arrive", p, () => document.querySelectorAll("#rows [data-id]").length === 3, null, 7000);
  const found = async t => { await p.fill("#find", t); await Z(100); return p.locator("#rows [data-id]").count(); }; ok("ORG-7 found by name, village and number", await found("bin") === 1 && await found("PURI") === 1 && await found("p0002") === 1 && await found("nobody at all") === 0); await p.fill("#find", ""); await pic(p, "wheels");
  await p.click('#rows [data-e="P0003"]'); await p.fill("#ename", "asha"); await p.fill("#evill", "Puri"); await p.click('#editform [value="ok"]'); await says("a name that is taken is refused", p, "already there"); await p.click('#rows [data-e="P0003"]'); await p.fill("#ename", "Binapani"); await p.click('#editform [value="ok"]'); await so("ORG-7 name edited", p, () => data.entries.some(e => e.id === "P0003" && e.name === "Binapani" && e.village === "Konark"));
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#csv")]), csv = readFileSync(await file.path(), "utf8"); ok("ORG-7 the list as a file for a spreadsheet", csv.startsWith("\ufeff\"No\"") && csv.split("\r\n").length === 4 && /-entries\.csv$/.test(file.suggestedFilename()) && csv.includes('"Binapani"'), file.suggestedFilename()); ok("a name cannot become a formula, quotes are doubled", csv.includes(`"'=1+1"`) && csv.includes('"Kon""ark"'));
  await p.click('#rows [data-id="P0001"]'); await Z(400); ok("ORG-3 one tap removes nobody", await p.evaluate(() => data.count === 3)); await p.click('#rows [data-id="P0001"]'); await so("ORG-7 two taps remove", p, () => data.count === 2 && !data.entries.some(e => e.id === "P0001"));
  await tab(p, "run"); await twice(p, '[data-do="close"]'); await p.waitForFunction(() => data.state === "closed"); await p.click("#spin"); await p.waitForFunction(() => data.spins.length === 1); await a.join("Late", "Puri"); await tab(p, "entries"); await so("a late wheel is named a guest", p, () => /Late.*a guest/.test(document.querySelector('#rows li:last-child').textContent), null, 7000); a.ws.close();
});

await part("reset", async () => {
  await fresh(true); const a = await Player.call(); await a.join("Asha", "Puri"); await so("she is here", p, () => data.count === 1, null, 7000); await p.click("#reset"); ok("ORG-8 says how many go", (await p.locator("#reset").textContent()).includes("delete 1 wheel")); await a.join("Bina", "Puri");       // comes between the two taps
  const [file] = await Promise.all([p.waitForEvent("download"), p.click("#reset")]), csv = readFileSync(await file.path(), "utf8"); ok("ORG-8 the list is downloaded first, also who came a moment ago", csv.includes("Asha") && csv.includes("Bina")); await so("then all is deleted", p, () => data.count === 0 && data.state === "waiting"); await says("and it says so", p, "2 wheels deleted"); a.ws.close();
});

await part("message", async () => {
  await fresh(); const a = await Player.call(); await p.fill("#note", "x".repeat(91)); ok("ORG-5 the field stops at 90 letters", (await p.inputValue("#note")).length === 90); await p.evaluate(() => document.getElementById("note").removeAttribute("maxlength")); await p.fill("#note", "x".repeat(91)); await p.click("#noteform button"); await says("ORG-5 a longer one is refused by the server", p, "up to 90"); await p.fill("#note", "ଖାଇବା ପରେ ଖେଳ"); await p.click("#noteform button"); await says("sent", p, "Sent to 1 phone."); ok("ORG-5 on the open phone", a.notes.join() === "ଖାଇବା ପରେ ଖେଳ", a.notes.join());
  ok("the field is empty again", await p.inputValue("#note") === ""); const b = await Player.call(); await Z(500); ok("ORG-5 not stored: who comes later does not get it", !b.notes.length && !JSON.stringify(b.view).includes("ଖାଇବା")); a.ws.close(); b.ws.close();
});

await part("news", async () => {
  await fresh(true); const c = await phone(null, { name: "listener" }), up = [], news = [], asks = []; c.on("websocket", w => { w.on("framesent", f => up.push(String(f.payload))); w.on("framereceived", f => { if (String(f.payload).startsWith('{"desk"')) news.push(Date.now()); }); }); await signIn(c); await Z(4500); c.on("request", r => { if (r.url().includes("/api")) asks.push(r.url()); });
  const sent = up.length, before = news.length, a = await Player.call(), t = Date.now(); for (let i = 0; i < 20; i++) { await a.join("Player " + i, "Puri"); await Z(600); } await so("ORG-9 all 20 arrive", c, () => data.count === 20, null, 6000); const l = news.slice(before), gaps = l.slice(1).map((x, i) => x - l[i]);
  ok("ORG-9 told over the socket, at most every 4 seconds", l.length >= 3 && gaps.every(g => g > 3800), JSON.stringify(gaps)); ok(`ORG-9 the page asked for nothing in ${Math.round((Date.now() - t) / 1000)} seconds`, up.length === sent && !asks.length, `${up.length - sent} messages, ${asks.length} requests`);
  await tab(c, "entries"); const row = c.locator("#rows .danger").first(); await row.click(); await a.join("One more", "Puri"); await Z(4400); ok("nothing moves under the finger before a second tap", await c.evaluate(() => data.count === 20 && !!document.querySelector(".sure"))); await so("and the news follows", c, () => data.count === 21, null, 5000); a.ws.close();
});

await part("no-socket", async () => {
  await fresh(); const c = await phone(null, { name: "nosocket" }); await c.addInitScript(() => { window.WebSocket = class { constructor() { setTimeout(() => this.onclose?.(), 30); } send() {} close() {} }; }); await signIn(c); ok("signed in by plain requests", true);
  await twice(c, '[data-do="open"]'); await so("commands work by plain requests", c, () => data.state === "open"); const a = await Player.call(); await a.join("Asha", "Puri"); await so("without a socket it asks by itself", c, () => data.count === 1, null, 7000); await twice(c, '[data-do="close"]'); await so("closed", c, () => data.state === "closed"); await so("the other page hears it over its socket", p, () => data.state === "closed", null, 6000); a.ws.close(); await c.close();
});

await part("dead-line", async () => {
  await fresh(); const c = await phone(null, { name: "deadline" }); let dead = false; c.errsExpected = true;      // a request without a network is an error in the browser's log
  await c.routeWebSocket(/\/api/, w => { if (dead) return w.close(); const s = w.connectToServer(); w.onMessage(m => { if (!dead) s.send(m); }); s.onMessage(m => { if (!dead) w.send(m); }); }); await c.route(/:\d+\/api$/, r => dead ? r.abort() : r.continue()); await signIn(c);
  dead = true; await twice(c, '[data-do="open"]'); await says("CMD-5 the page says that it did not work", c, "No connection", 14000); await so("and that it has no signal", c, () => document.getElementById("now").textContent.includes("no signal")); await pic(c, "no-signal"); dead = false; await so("the line comes back by itself", c, () => !document.getElementById("now").textContent.includes("no signal"), null, 20000);
  await Z(1500); ok("CMD-5 the command is not repeated by itself", await c.evaluate(() => data.state === "waiting") && await p.evaluate(() => data.state === "waiting")); await twice(c, '[data-do="open"]'); await so("pressed again, it works", c, () => data.state === "open"); await c.close();
});

await part("fits", async () => {
  await fresh(true); const a = await Player.call(); for (let i = 0; i < 6; i++) await a.join(i % 2 ? "W".repeat(39) + i : "ନୂଆ ନାମ " + i, i % 3 ? "ଭୁବନେଶ୍ୱର" : "M".repeat(40)); a.begin(); await Z(200); await twice(p, '[data-do="close"]'); await p.waitForFunction(() => data.state === "closed" && data.count === 6);
  for (const [w, h] of [[320, 568], [360, 640], [412, 915]]) { await p.setViewportSize({ width: w, height: h });
    for (const t of ["run", "places", "entries", "more"]) { await tab(p, t); await p.evaluate(() => scrollTo(0, 0)); await pic(p, `fits-${w}-${t}`);
      const wide = await p.evaluate(() => { const out = [...document.querySelectorAll("main *")].filter(e => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + .5 || e.getBoundingClientRect().left < -.5) && !e.matches("#top")); return [document.documentElement.scrollWidth > innerWidth, ...out.map(e => e.id || e.className || e.tagName)]; }); ok(`${t} fits ${w} px`, !wide[0] && wide.length === 1, wide.join());
      const small = await p.evaluate(() => [...document.querySelectorAll("button")].filter(b => b.offsetParent && b.getBoundingClientRect().height < 42).map(b => b.textContent)); ok(`buttons for a thumb, ${t} ${w} px`, !small.length, small.join());
      await p.evaluate(() => scrollTo(0, 1e6)); const free = await p.evaluate(() => { const last = [...document.querySelectorAll("section:not([hidden]) > *")].at(-1).getBoundingClientRect().bottom; return last <= document.getElementById("tabs").getBoundingClientRect().top; }); ok(`the end of ${t} is above the tabs, ${w} px`, free); } }
  await p.setViewportSize({ width: 360, height: 640 }); a.ws.close(); await tab(p, "run"); await twice(p, "#reset"); await p.waitForFunction(() => data.state === "waiting");
});
await end();
