// Every screen of Konark in demo mode, version 1 and version 2 in the same state, as pictures to be looked at side by side.
// The two phones are played by the same taps at the same moment; chance is switched off in the page (the same random numbers for both).
import { join } from "node:path";
import { DIR, PORT, Z, at, browser, end, ok, part, phone, pic } from "./kit.mjs";
const N = 24, V2 = +(process.env.QUIZ_AT || PORT.dev), PLAN = Array.from({ length: N }, (_, q) => (q * 7 + (q >> 2)) % 4);
/** Both versions with the same storage; `hash`: where to open. */
const opened = []; const closeAll = async () => { for (const p of opened.splice(0)) await p.context().close().catch(() => {}); };
async function pair(name, { hash = "", keep = {}, w = 360, h = 640 } = {}) {
  await closeAll(); const both = [];
  for (const [v, port] of [["v1", PORT.v1], ["v2", V2]]) {
    const p = await phone(null, { w, h, name: `${name}-${v}` }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: "const API=\"\";" }));
    await p.addInitScript(keep => { if (!sessionStorage.begun) { sessionStorage.begun = 1; for (const [k, v] of Object.entries({ geared: 1, ...keep })) localStorage.setItem("chaka-" + k, JSON.stringify(v)); } let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }, keep);
    await p.goto(at(port) + "/" + hash); p.v = v; both.push(p); opened.push(p);
  }
  return both;
}
/** The two pictures beside each other in one file: version 1 on the left. */
const sheet = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
async function shot(both, name, sel) {
  const pics = await Promise.all(both.map(p => sel ? p.locator(sel).screenshot() : p.screenshot())); const b = both[0].viewportSize();
  await sheet.setViewportSize({ width: b.width * 4 + 24, height: b.height * 2 });
  await sheet.setContent(`<body style="margin:0;display:flex;gap:24px;background:#0ff">${pics.map(x => `<img style="width:${b.width * 2}px" src="data:image/png;base64,${x.toString("base64")}">`).join("")}`); await sheet.waitForFunction(() => [...document.images].every(i => i.complete));
  await sheet.screenshot({ path: join(DIR, name + ".png") });
}
const all = (both, run) => Promise.all(both.map(run)), tap = (both, sel) => all(both, p => p.tap(sel));
const carved = both => all(both, p => p.waitForSelector("#opts:not(.wait)", { timeout: 8000 })), some = n => PLAN.map((a, q) => q < n ? a : null);
const number = p => p.locator("#qn").textContent(), say = p => p.evaluate(() => document.getElementById("say").hidden ? "" : document.getElementById("say").textContent);
/** The boxes of the named parts are the same in both, to one pixel. */
async function same(both, name, parts) {
  const [a, b] = await all(both, p => p.evaluate(parts => parts.map(s => { const e = document.querySelector(s); if (!e) return s + " missing"; const b = e.getBoundingClientRect(); return `${s} ${b.width ? [b.left, b.top, b.width, b.height].map(v => Math.round(v)).join(" ") : "away"}`; }), parts));
  const off = a.map((x, i) => [x, b[i]]).filter(([x, y]) => { const n = s => s.split(" ").slice(-4).map(Number); return x !== y && !(n(x).every((v, i) => Math.abs(v - n(y)[i]) <= 1)); }); ok(`${name}: every part has version 1's place`, !off.length, off.map(o => o.join(" -> ")).join(" | "));
}
const texts = async (both, name, sels) => { const [a, b] = await all(both, p => p.evaluate(sels => sels.map(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, "")).join("|")), sels)); ok(`${name}: the same words`, a.join() === b.join(), sels.filter((_, i) => a[i] !== b[i]).map(s => `${s}: ${a[sels.indexOf(s)]} -> ${b[sels.indexOf(s)]}`).join(" || ")); };
const SIZES = (process.env.SIZES || "360x640").split(",").map(s => s.split("x").map(Number));

for (const [w, h] of SIZES) {
  const s = w === 360 && h === 640 ? "" : `${w}-`;
  await part(`${s}gate`, async () => {
    const both = await pair("gate", { w, h }); await all(both, p => p.waitForSelector("#enter")); await Z(1500); await shot(both, `${s}01-gate`); await same(both, "gate", ["#gate", "#gatet", "#gate p", "#gatetime", "#gatepic", "#enter", "#enter .hand"].slice(0, 5)); await texts(both, "gate", ["#gatet", "#gatetime", "#enter", "#gatepic text"]);
    await all(both, p => p.evaluate(() => { document.getElementById("gate").classList.add("in"); document.getAnimations().forEach(a => a.pause()); }));
    for (const [i, ms] of [500, 950, 1400, 2200, 2900, 3400, 4300, 4950].entries()) { await all(both, p => p.evaluate(ms => { document.getAnimations().forEach(a => { a.currentTime = ms; }); }, ms)); await shot(both, `${s}02-gate-opens-${i + 1}`); }
    await all(both, p => p.evaluate(() => { document.getElementById("gate").classList.remove("in"); document.getElementById("enter").click(); }));
    await all(both, p => p.waitForSelector("#gate", { state: "hidden", timeout: 8000 })); await Z(400); await shot(both, `${s}03-lobby`);
  });
  await part(`${s}gate-time`, async () => {
    const both = await pair("time", { w, h }); const took = await all(both, async p => { await p.waitForSelector("#enter"); await Z(900); return p.evaluate(() => new Promise(r => { const g = document.getElementById("gate"), t = performance.now(); new MutationObserver(() => g.hidden && r(Math.round(performance.now() - t))).observe(g, { attributes: true }); document.getElementById("enter").click(); })); });
    ok("the entrance takes 5.2 s in both (GATE-1)", took.every(t => t > 5150 && t < 6200) && Math.abs(took[0] - took[1]) < 250, took.join(" / "));
  });
  await part(`${s}temple`, async () => {
    const both = await pair("temple", { hash: "#/konark", w, h }); await all(both, p => p.waitForFunction(() => document.getElementById("ktemple").style.visibility === "hidden", null, { timeout: 12000 })); await Z(1200); await shot(both, `${s}04-temple`);
    await same(both, "temple", ["#konark", "#konark h1", "#konark .count", "#look", "#kpic", "#add", "nav"]); await texts(both, "temple", ["#konark h1", "#cntn", "#add", "nav button"]);
    const box = await all(both, p => p.locator("#look").boundingBox()); ok("the picture is the same size", box[0].height === box[1].height);
    await tap(both, "#add"); for (const ms of [900, 900]) { await Z(ms); await shot(both, `${s}05-wheel-rolls-${ms === 900 ? Date.now() % 1000 : 0}`); }
    await Z(2500); await shot(both, `${s}06-wheel-set`); for (let i = 0; i < 3; i++) await all(both, p => p.evaluate(() => document.getElementById("add").click())); await all(both, p => p.waitForFunction(() => document.getElementById("count").textContent === "୧୩", null, { timeout: 15000 })); await Z(1800); await shot(both, `${s}07-other-side`);
    await texts(both, "other side", ["#flank", "#cntn"]); await tap(both, "#look"); await Z(1400); await shot(both, `${s}08-first-side`); await texts(both, "first side", ["#flank"]);
  });
}
/* ---------- the question screen ---------- */
const PARTS = ["header", "#home", "#gear", "#wheelbox", "#wheelbox > svg", "#hubarr", "#qpanel", "#qpanel > .q", "#qn", "#leaf", "#hint", "#opts .opt:nth-child(1)", "#opts .opt:nth-child(2)", "#opts .opt:nth-child(3)", "#opts .opt:nth-child(4)", "#prev", "#aid", "#next"];
const STILL = PARTS.filter(s => s !== "#hubarr");      // the ring in the middle breathes
const playing = (name, draft, cur, more = {}) => pair(name, { hash: "#/build", ...more, keep: { draft, at: cur, ...more.keep } }).then(async b => { await all(b, p => p.waitForSelector("#qpanel")); return b; });
const ready = both => all(both, p => p.waitForFunction(() => document.querySelectorAll("#spin image").length >= 25 && [...document.images].every(i => i.complete))).then(() => Z(900));
const said = p => p.waitForFunction(() => !document.getElementById("say").hidden, null, { timeout: 9000 });

await part("carving", async () => {
  const both = await pair("carving"); await all(both, p => p.waitForSelector("#enter")); await all(both, p => p.evaluate(() => { localStorage.setItem("chaka-at", "0"); })); await all(both, p => p.goto(p.url().split("#")[0] + "#/build")); await all(both, p => p.reload()); await all(both, p => p.waitForSelector("#qpanel"));
  await carved(both); await Z(700); await shot(both, "10-first-question"); await same(both, "first question", STILL);
  // the timing of the carving: the same delays on the same answers
  const d = await all(both, p => p.evaluate(() => { document.getElementById("next").click(); return new Promise(r => requestAnimationFrame(() => { const t = performance.now(), o = document.getElementById("opts"), list = [...o.children].map(e => getComputedStyle(e).animationDelay + " " + getComputedStyle(e).animationDuration); const w = () => o.classList.contains("wait") ? requestAnimationFrame(w) : r({ list: list.join(), ms: performance.now() - t }); w(); })); }));
  ok("answers are carved in at the same pace (PLAY-1)", d[0].list === d[1].list && Math.abs(d[0].ms - d[1].ms) < 250, JSON.stringify(d));
});
await part("questions", async () => {
  const both = await playing("questions", [...some(23)], 0, { keep: { voice: "" } }); await ready(both); const list = ["#qn", "#qt", "#opts .opt", "#storyt", "#hubn", "#prev", "#next", "#spin .spoke text"];
  for (let i = 0; i < N; i++) { const q = (i + 23) % N; await all(both, p => p.waitForFunction(n => [...(document.getElementById("qn").textContent.match(/[୦-୯]+/)?.[0] ?? "୦")].reduce((a, c) => a * 10 + c.charCodeAt(0) % 16 - 6, 0) === n, q + 1)); await Z(q % 6 ? 60 : 1500);
    await texts(both, `question ${q + 1}`, list); await same(both, `question ${q + 1}`, STILL); if ([0, 6, 12, 19].includes(q) || q === 23) { await Z(1500); await shot(both, `11-question-${q + 1}`); } await tap(both, "#next"); await Z(5); }
});
await part("story", async () => {
  const both = await playing("story", some(3), 3); await carved(both); await ready(both); await tap(both, "#leaf"); await all(both, p => p.waitForSelector("#leaf.now", { timeout: 12000 })); await Z(2000); await shot(both, "12-story-told"); await same(both, "story", STILL); await texts(both, "story", ["#storyt"]);
  const hub = await both[0].evaluate(() => { const b = document.getElementById("wheelbox").getBoundingClientRect(); return [b.left + b.width / 2, b.bottom - 14]; }); await all(both, p => p.touchscreen.tap(...hub)); await Z(300); await shot(both, "13-story-locks"); await texts(both, "locked", ["#say"]);
  await tap(both, "#leaf"); await Z(400); await tap(both, "#gear"); await Z(500); await shot(both, "14-settings"); await same(both, "settings", ["#prefs > div", "#prefst", "#prefsx", ".vs", "#auto", "#mute", "#stock"]); await texts(both, "settings", ["#prefst", ".vs", "#auto", "#mute", "#awake", "#full"]);
});
await part("second", async () => {
  const both = await playing("second", some(6), 6, { keep: { voice: "" } }); await carved(both); await ready(both); await shot(both, "15-second-chance-before"); await texts(both, "before", ["#storyt"]); await tap(both, "#leaf"); await Z(200); await texts(both, "why not yet", ["#say"]);
  await tap(both, '#opts [data-a="2"]'); await all(both, p => p.waitForSelector("#next.call", { timeout: 9000 })); await Z(500); await shot(both, "16-second-chance-keep"); await texts(both, "keep or change", ["#say", "#next", "#storyt"]); await same(both, "keep or change", STILL);
  await tap(both, "#next"); await Z(1600); await texts(both, "after keeping", ["#qn", "#next"]);
});
for (const [n, name] of [[11, "half"], [17, "last quarter"]]) await part(name, async () => {
  const both = await playing(name.replace(" ", "-"), some(n), n, { keep: { voice: "" } }); await carved(both); await ready(both); const t = Date.now(); await tap(both, `#opts [data-a="${(PLAN[n - 1] + 1) % 4}"]`); await all(both, p => p.waitForSelector("#half:not([hidden])")); await texts(both, name, ["#halft", "#halfp"]); await same(both, name, ["#halfwheel", "#halft", "#halfp"]);
  await all(both, p => p.evaluate(() => { document.getElementById("petals").style.opacity = 0; document.querySelector("#halfwheel svg").getAnimations().forEach(a => { a.pause(); a.currentTime = 1500; }); })); await shot(both, `17-${n + 1}-answers-rolling`);
  await all(both, p => p.evaluate(() => document.querySelector("#halfwheel svg").getAnimations().forEach(a => { a.currentTime = 3400; }))); await shot(both, `17-${n + 1}-answers`);
});
await part("invites", async () => {
  const both = await playing("invites", some(4), 4, { keep: { voice: "" } }); await carved(both); await ready(both);
  await all(both, async p => { for (let i = 0; i < 6; i++) { if (await p.locator("#wheelbox.call").count()) return; await p.waitForSelector("#opts:not(.wait)", { timeout: 9000 }); await Z(1600); const next = await p.locator("#next.call").count(); if (next) await p.tap("#next"); else await p.tap(`#opts [data-a="${i % 3}"]`); await Z(2600); } }); ok("both invite to spin (PLAY-8)", (await all(both, p => p.locator("#wheelbox.call").count())).every(Boolean));
  await all(both, p => p.evaluate(() => document.getAnimations().forEach(a => { a.pause(); a.currentTime = 900; }))); await shot(both, "18-invitation");
});
await part("spin", async () => {
  const both = await playing("spin", some(2), 2, { keep: { voice: "" } }); await carved(both); await ready(both);
  // the turn of both wheels, noted by the page at every frame
  const runs = await all(both, p => p.evaluate(() => new Promise(r => { const s = document.getElementById("spin"), read = () => +s.style.transform.match(/-?[\d.]+(?=deg)/)[0], from = read(), list = [], t0 = performance.now(); document.getElementById("hubgo").dispatchEvent(new MouseEvent("click", { bubbles: true })); const f = t => { list.push([t - t0, read()]); t - t0 < 4300 ? requestAnimationFrame(f) : r({ from, list }); }; requestAnimationFrame(f); })));
  const curve = runs.map(({ from, list }) => { const end = list.at(-1)[1]; return [600, 1140, 1900, 2800, 3500, 3850].map(ms => Math.round((list.findLast(x => x[0] <= ms)[1] - from) / (end - from) * 100)); });
  ok("the wheel turns like stone, as in version 1 (PLAY-4, PACE-1)", curve[0].every((v, i) => Math.abs(v - curve[1][i]) <= 4) && curve[1][0] < 14 && curve[1].at(-1) === 100, JSON.stringify(curve));
  await Z(1500); await tap(both, '#opts [data-a="1"]').catch(() => {});
});
await part("words", async () => {
  // somebody in a hurry: the lines of both versions come from the same lists
  const both = await playing("words", some(0), 0, { keep: { voice: "" } }); await carved(both); await ready(both); const seen = [[], []];
  for (let i = 0; i < 9; i++) { await tap(both, "#next"); await Z(700); (await all(both, say)).forEach((t, j) => seen[j].push(t)); if (i === 1) await shot(both, "19-skipped"); }
  const v1 = await both[0].evaluate("[...TEASE.skip,...TEASE.fast]"); ok("every skipped question gets a line of version 1, never the same twice running (PLAY-7)", seen.every(l => l.every((t, i) => v1.includes(t) && t !== l[i - 1])), JSON.stringify(seen)); ok("in the same order", seen[0].slice(2, 6).join() === seen[1].slice(2, 6).join(), JSON.stringify(seen.map(l => l.slice(2, 6))));
});
await part("guess", async () => {
  const both = await playing("guess", some(1), 1, { keep: { voice: "" } }); await carved(both); await ready(both); await all(both, p => p.waitForFunction(() => !document.getElementById("say").hidden, null, { timeout: 32000 })); await Z(200); await texts(both, "after 25 s", ["#say"]); await shot(both, "20-hint"); await same(both, "hint", STILL);
  await all(both, p => p.waitForSelector("#opts .guess", { timeout: 30000 })); await Z(400); await texts(both, "after 40 s", ["#say", "#aidt"]); await shot(both, "21-guess");
});
/* ---------- the end of a game, and the event as the demo shows it ---------- */
const finish = async (name, more = {}) => {
  const both = await playing(name, some(23), 23, more); await all(both, p => p.addStyleTag({ content: "#petals{opacity:0!important}" })); await carved(both); await ready(both);
  await tap(both, '#opts [data-a="1"]'); await all(both, p => p.waitForSelector("#ready:not([hidden])", { timeout: 9000 })); return both;
};
await part("ready", async () => {
  const both = await finish("ready"); await Z(1500); await shot(both, "30-ready"); await same(both, "ready", ["#wheelbox", "#wheelbox > svg", "#ready", "#ready h1", "#rollbtn", "#again"]); await texts(both, "ready", ["#ready h1", "#rollbtn", "#again"]);
  await tap(both, "#rollbtn"); await all(both, p => p.waitForSelector("#who:not([hidden])")); await Z(500); await shot(both, "31-whose-wheel"); await same(both, "whose wheel", ["#who form", "#who h1", "#wvill", "#wchips", "#wname", "#wgo", "#wcancel"]); await texts(both, "whose wheel", ["#who h1", "#who label", "#who p", "#wgo", "#wcancel"]);
});
await part("roll", async () => {
  const both = await finish("roll", { keep: { me: { name: "ମନୋଜ", village: "ରାମପୁର" } } }); await tap(both, "#rollbtn"); await all(both, async p => { if (await p.locator("#who:not([hidden])").count()) await p.tap("#wgo"); }); await all(both, p => p.waitForSelector("#roll:not([hidden])")); await Z(200);
  const hold = ms => all(both, p => p.evaluate(ms => document.querySelector("#rollwheel svg").getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), ms)); await hold(1200); await shot(both, "32-sent-rolling"); await hold(5000); await shot(both, "33-sent");
  await same(both, "sent", ["#rollwheel", "#roll h1", "#torath"]); await texts(both, "sent", ["#roll h1", "#torath"]);
  await tap(both, "#torath"); await all(both, p => p.waitForSelector("#konark:not([hidden])")); await all(both, p => p.waitForFunction(() => document.getElementById("count").textContent === "୧୦", null, { timeout: 9000 })); await Z(1500); await shot(both, "34-own-wheel-in-the-temple");
  await tap(both, 'nav [data-v="board"]'); await Z(900); await shot(both, "35-villages"); await same(both, "villages", ["#live h1", "#villages", "#live .how", "nav"]); await texts(both, "villages", ["#live h1", "#live .how", "#tosun"]);
  await all(both, p => p.evaluate(() => scrollTo(0, 9999))); await Z(300); await shot(both, "36-villages-below");
  await tap(both, "#tosun"); await Z(700); await shot(both, "37-sun-wheel"); await same(both, "sun wheel", ["#sunny h1", ".sunbox", "#sunwheel", "#sunwheel svg"]); await texts(both, "sun wheel", ["#sunny h1", "#sunspin", "#reveal"]);
  const speed = await all(both, async p => { await p.tap("#sunspin"); return p.evaluate(() => new Promise(r => { const t = performance.now(), f = () => document.getElementById("sunsay").textContent.trim() ? r(Math.round(performance.now() - t)) : requestAnimationFrame(f); setTimeout(f, 1500); })); }); ok("the Sun wheel turns as long as in version 1", Math.abs(speed[0] - speed[1]) < 500, speed.join(" / "));
  await Z(1200); await shot(both, "38-sun-wheel-stands"); await all(both, p => p.evaluate(() => scrollTo(0, 9999))); await tap(both, "#reveal"); await Z(5000); await shot(both, "39-race"); await same(both, "race", ["#racetitle", "#lanes", ".lane"]);
  await all(both, p => p.waitForSelector("#back:not([hidden])", { timeout: 15000 })); await Z(1800); await shot(both, "40-winners"); await all(both, p => p.evaluate(() => scrollTo(0, 9999))); await Z(300); await shot(both, "41-winners-below"); await texts(both, "winners", ["#awards h2", "#back"]);
  ok("both offer the own wheel", (await all(both, p => p.locator(".mycard").count())).every(Boolean)); await all(both, p => p.locator("#mine .mycard").evaluate(e => e.click())); await all(both, p => p.waitForSelector("#own:not([hidden])")); await all(both, p => p.evaluate(() => scrollTo(0, 0))); await Z(900); await shot(both, "42-own-wheel");
  await same(both, "own wheel", ["#own h1", "#ownname", "#ownwheel", "#owntip", "#ownlist", "#ownlist li"]); await texts(both, "own wheel", ["#own h1", "#ownname", "#owntip", "#ownlist li", "#ownboard"]); await all(both, p => p.evaluate(() => document.querySelectorAll("#ownlist li")[7].scrollIntoView())); await Z(300); await shot(both, "43-own-list");
});
await end();
