// The organiser and any number of players from the command line, for looking at the pages by hand. In the container:
//   node tests/browser/desk.mjs [command[:json]]…      open close reveal spin unspin reset · countdown:20 (seconds) · players:5 · note:{"text":"…"} · places, edit, remove
//   node tests/browser/desk.mjs door                   what the server gives to somebody who has no pass
// It takes the made-up PIN from the test server's own file and prints neither the PIN, a pass nor the right answers. API_AT: another server.
import { readFileSync } from "node:fs";

const vars = Object.fromEntries(readFileSync("/srv/quiz/worker/.dev.vars", "utf8").split("\n").filter(Boolean).map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
const API = process.env.API_AT || "http://localhost:8787", origin = vars.ORIGINS.split(",")[0], pass = vars.ADMIN_PIN, spins = "ABCD";
async function ask(what, data = {}) {
  const r = await fetch(API + "/api", { method: "POST", headers: { origin, "content-type": "text/plain" }, body: JSON.stringify([{ id: 1, do: what, data }]) }), all = await r.json();
  if (!Array.isArray(all)) return { error: all.error, status: r.status }; return { view: all.find(d => "view" in d)?.view, ...all.find(d => "re" in d) };
}
const desk = async () => { const r = await ask("desk", { pass }); if (r.error) throw new Error("desk: " + r.error); return r.ok; };
const line = d => `${d.state} · ${d.count} sent · ${d.screens} phones · ${d.lobby} in the lobby · ${d.started} started · ${d.spins.length} drawn${d.start ? ` · starts in ${Math.round((d.start - d.now) / 1000)} s` : ""}`;

if (process.argv[2] === "door") {
  for (const what of ["desk", "open", "reset"]) { const r = await ask(what, { confirm: "DELETE ALL" }); console.log(`${what} without a pass:`, r.error ?? "TAKEN", r.status ?? ""); }
  const ws = new WebSocket(API.replace("http", "ws") + "/api?desk", { headers: { origin } }), got = [];
  ws.onmessage = e => got.push(JSON.parse(e.data)); await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error("no socket")); }); await new Promise(r => setTimeout(r, 1500)); ws.close();
  console.log("on the organiser's socket, unasked:", got.length ? got.map(d => Object.keys(d).join() + (d.desk?.pass ? " with a pass" : "")).join(" · ") : "nothing"); process.exit(0);
}
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf(":"), what = i < 0 ? arg : arg.slice(0, i), more = i < 0 ? "" : arg.slice(i + 1), d = await desk(), seen = { round: d.round, state: d.state, spins: d.spins.length };
  if (what === "players") {
    for (let n = 0; n < +more; n++) {
      const r = await ask("join", { req: crypto.randomUUID(), round: d.round, name: `ଖେଳାଳି ${d.count + n + 1}`, village: d.places[n % 3] ?? "ପୁରୀ", answers: Array.from({ length: 24 }, () => spins[Math.floor(Math.random() * 4)]).join(""), helped: n % 5 });
      if (r.error) console.log("player:", r.error);
    }
  } else {
    const r = await ask(what, { pass, seen, ...(what === "spin" || what === "unspin" ? { n: d.spins.length } : what === "reset" ? { confirm: "DELETE ALL" } : what === "countdown" ? { at: d.now + +more * 1000 } : more ? JSON.parse(more) : {}) });
    if (r.error) console.log(`${what}: ${r.error}`);
  }
}
const d = await desk(); console.log(line(d)); for (const e of d.entries) console.log(` ${e.id} ${e.guest ? "guest" : e.rank + "."} ${e.name} (${e.village}) ${e.score}`);
