// Version 1 and version 2 of Konark as two phones in the same state, for the tests that hold them beside each other.
import { join } from "node:path";
import { DIR, PORT, Z, at, browser, ok, phone } from "./kit.mjs";
export const N = 24, V2 = +(process.env.QUIZ_AT || PORT.dev), PLAN = Array.from({ length: N }, (_, q) => (q * 7 + (q >> 2)) % 4);
const opened = [], closeAll = async () => { for (const p of opened.splice(0)) await p.context().close().catch(() => {}); };
/** Both versions with the same storage; `hash`: where to open; `api`: the address of a server, none = demo mode; `random`: every chance is this number; `first`: runs before the page does. */
export async function pair(name, { hash = "", keep = {}, w = 360, h = 640, api = "", random = null, first = null } = {}) {
  await closeAll(); const both = [];
  for (const [v, port] of [["v1", PORT.v1], ["v2", V2]]) {
    const p = await phone(null, { w, h, name: `${name}-${v}` }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: `const API=${JSON.stringify(api)};` }));
    await p.addInitScript(({ keep, random }) => { if (!sessionStorage.begun) { sessionStorage.begun = 1; for (const [k, v] of Object.entries({ geared: 1, ...keep })) localStorage.setItem("chaka-" + k, JSON.stringify(v)); } let s = 7; Math.random = random === null ? () => (s = (s * 16807) % 2147483647) / 2147483647 : () => random; }, { keep, random });
    if (first) await first(p, v); await p.goto(at(port) + "/" + hash); p.v = v; both.push(p); opened.push(p);
  }
  return both;
}
/** The two pictures beside each other in one file: version 1 on the left. */
const sheet = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
export async function shot(both, name, sel) {
  const pics = await Promise.all(both.map(p => sel ? p.locator(sel).screenshot() : p.screenshot())); const b = both[0].viewportSize();
  await sheet.setViewportSize({ width: b.width * 4 + 24, height: b.height * 2 });
  await sheet.setContent(`<body style="margin:0;display:flex;gap:24px;background:#0ff">${pics.map(x => `<img style="width:${b.width * 2}px" src="data:image/png;base64,${x.toString("base64")}">`).join("")}`); await sheet.waitForFunction(() => [...document.images].every(i => i.complete));
  await sheet.screenshot({ path: join(DIR, name + ".png") });
}
export const all = (both, run) => Promise.all(both.map(run)), tap = (both, sel) => all(both, p => p.tap(sel));
export const carved = both => all(both, p => p.waitForSelector("#opts:not(.wait)", { timeout: 8000 })), some = n => PLAN.map((a, q) => q < n ? a : null);
export const say = p => p.evaluate(() => document.getElementById("say").hidden ? "" : document.getElementById("say").textContent);
/** The boxes of the named parts are the same in both, to one pixel. */
export async function same(both, name, parts) {
  const [a, b] = await all(both, p => p.evaluate(parts => parts.map(s => { const e = document.querySelector(s); if (!e) return s + " missing"; const b = e.getBoundingClientRect(); return `${s} ${b.width ? [b.left, b.top, b.width, b.height].map(v => Math.round(v)).join(" ") : "away"}`; }), parts));
  const off = a.map((x, i) => [x, b[i]]).filter(([x, y]) => { const n = s => s.split(" ").slice(-4).map(Number); return x !== y && !(n(x).every((v, i) => Math.abs(v - n(y)[i]) <= 1)); }); ok(`${name}: every part has version 1's place`, !off.length, off.map(o => o.join(" -> ")).join(" | "));
}
export const texts = async (both, name, sels) => { const [a, b] = await all(both, p => p.evaluate(sels => sels.map(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, "")).join("|")), sels)); ok(`${name}: the same words`, a.join() === b.join(), sels.filter((_, i) => a[i] !== b[i]).map(s => `${s}: ${a[sels.indexOf(s)]} -> ${b[sels.indexOf(s)]}`).join(" || ")); };
export const PARTS = ["header", "#home", "#gear", "#wheelbox", "#wheelbox > svg", "#hubarr", "#qpanel", "#qpanel > .q", "#qn", "#leaf", "#hint", "#opts .opt:nth-child(1)", "#opts .opt:nth-child(2)", "#opts .opt:nth-child(3)", "#opts .opt:nth-child(4)", "#prev", "#aid", "#next"];
export const STILL = PARTS.filter(s => s !== "#hubarr");      // the ring in the middle breathes
export const playing = (name, draft, cur, more = {}) => pair(name, { hash: "#/build", ...more, keep: { draft, at: cur, ...more.keep } }).then(async b => { await all(b, p => p.waitForSelector("#qpanel")); return b; });
export const ready = both => all(both, p => p.waitForFunction(() => document.querySelectorAll("#spin image").length >= 25 && [...document.images].every(i => i.complete))).then(() => Z(900));
