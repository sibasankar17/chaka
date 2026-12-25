// The organiser and any number of players from the command line, for looking at the pages by hand. In the container:
//   node tests/browser/desk.mjs [command[:json]]…      open close reveal spin unspin reset · countdown:20 (seconds) · players:5 · note:{"text":"…"} · places, edit, remove
//   node tests/browser/desk.mjs door                   what the server gives to somebody who has no pass
//   node tests/browser/desk.mjs codes                  signing in with codes, right, old and wrong, until it is locked (a server of its own, without OPEN_DESK)
// The test server hands out a pass by itself (OPEN_DESK); neither the pass nor the right answers are printed. API_AT: another server.
import { readFileSync } from "node:fs";
import { codeAt, secretOf, stepAt } from "../../server/src/totp.ts";

const vars = Object.fromEntries(readFileSync("/srv/quiz/worker/.dev.vars", "utf8").split("\n").filter(Boolean).map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
const API = process.env.API_AT || "http://localhost:8787", origin = vars.ORIGINS.split(",")[0], letters = "ABCD";
async function ask(what, data = {}, ip = "") {
  const r = await fetch(API + "/api", { method: "POST", headers: { origin, "content-type": "text/plain", ...(ip && { "cf-connecting-ip": ip }) }, body: JSON.stringify([{ id: 1, do: what, data }]) }), all = await r.json();
  if (!Array.isArray(all)) return { error: all.error, status: r.status }; return { view: all.find(d => "view" in d)?.view, ...all.find(d => "re" in d) };
}
/** The door as a stranger finds it: the organiser's socket, unasked. */
async function socket(ms) {
  const ws = new WebSocket(API.replace("http", "ws") + "/api?desk", { headers: { origin } }), got = []; let first; const news = new Promise(r => { first = r; });
  ws.onmessage = e => { got.push(JSON.parse(e.data)); first(); }; await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error("no socket")); }); await Promise.race([news, new Promise(r => setTimeout(r, ms))]); ws.close(); return got;
}
const desk = async () => { const r = await ask("desk", { pass }); if (r.error) throw new Error("desk: " + r.error); return r.ok; };
const line = d => `${d.state} · ${d.count} sent · ${d.screens} phones · ${d.lobby} in the lobby · ${d.started} started · ${d.spins.length} drawn${d.start ? ` · starts in ${Math.round((d.start - d.now) / 1000)} s` : ""}`;

if (process.argv[2] === "door") {
  for (const what of ["desk", "open", "reset"]) { const r = await ask(what, { confirm: "DELETE ALL" }); console.log(`${what} without a pass:`, r.error ?? "TAKEN", r.status ?? ""); }
  const got = await socket(1500); console.log("on the organiser's socket, unasked:", got.length ? got.map(d => Object.keys(d).join() + (d.desk?.pass ? " with a pass" : "")).join(" · ") : "nothing"); process.exit(0);
}
if (process.argv[2] === "codes") {
  const secret = secretOf(vars.ADMIN_TOTP), now = stepAt(Date.now()), code = d => codeAt(secret, now + d), all = await Promise.all([-2, -1, 0, 1, 2].map(code)); let n = 0, ip = "10.0.0.1", mine = "";
  const wrong = () => { let c; do c = String(100000 + 7919 * ++n); while (all.includes(c)); return c; }, tell = async (what, c, at = ip) => { const r = await ask("login", { code: c }, at); if (r.ok) mine = r.ok.pass; console.log(`${what}: ${r.error ?? "signed in"}`); return r; };
  await tell("a minute old", await code(-2)); await tell("the right one", await code(0)); await tell("the same again", await code(0)); await tell("the one before it", await code(-1)); await tell("a wrong one", wrong()); await tell("no code at all", "");
  await tell("a sixth try from this address, with the right one", await code(1)); await tell("the right one from another address", await code(1), "10.0.0.2");
  let tries = 0, r; do { ip = `10.0.1.${Math.floor(tries / 4)}`; r = await ask("login", { code: wrong() }, ip); tries++; } while (r.error === "wrong_code" && tries < 100); console.log(`other addresses, 4 tries each: after ${tries - 1} more wrong ones ${r.error}, also from a new address: ${(await ask("login", { code: "" }, "10.0.2.1")).error}`);
  const d = await ask("desk", { pass: mine }); console.log("who is signed in stays so:", d.error ?? "yes"); const s = d.ok; console.log("a new round:", (await ask("reset", { pass: mine, confirm: "DELETE ALL", seen: { round: s.round, state: s.state, spins: s.spins.length } })).error ?? "yes", "· still locked:", (await ask("login", { code: "" }, "10.0.2.1")).error); process.exit(0);
}
const pass = (await socket(3000))[0]?.desk?.pass; if (!pass) { console.error("this server lets nobody in without a code"); process.exit(1); }
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf(":"), what = i < 0 ? arg : arg.slice(0, i), more = i < 0 ? "" : arg.slice(i + 1), d = await desk(), seen = { round: d.round, state: d.state, spins: d.spins.length };
  if (what === "players") {
    for (let n = 0; n < +more; n++) {
      const r = await ask("join", { req: crypto.randomUUID(), round: d.round, name: `ଖେଳାଳି ${d.count + n + 1}`, village: d.places[n % 3] ?? "ପୁରୀ", answers: Array.from({ length: 24 }, () => letters[Math.floor(Math.random() * 4)]).join(""), helped: n % 5 });
      if (r.error) console.log("player:", r.error);
    }
  } else {
    const r = await ask(what, { pass, seen, ...(what === "spin" || what === "unspin" ? { n: d.spins.length } : what === "reset" ? { confirm: "DELETE ALL" } : what === "countdown" ? { at: d.now + +more * 1000 } : more ? JSON.parse(more) : {}) });
    if (r.error) console.log(`${what}: ${r.error}`);
  }
}
const d = await desk(); console.log(line(d)); for (const e of d.entries) console.log(` ${e.id} ${e.guest ? "guest" : e.rank + "."} ${e.name} (${e.village}) ${e.score}`);
