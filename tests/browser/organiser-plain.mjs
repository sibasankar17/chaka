// The organiser's page belongs to the framework: a quiz played together, without groups and Sun wheel, gets it in its own name and
// colour, and nothing in it speaks of another quiz or of options that are off. A quiz for one has none. The server is a stand-in here.
import { build, runnerImport } from "vite";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { end, ok, part, phone, pic } from "./kit.mjs";

const tmp = mkdtempSync(join(tmpdir(), "plain-")), { configFor } = (await runnerImport("/app/tools/plugin.ts", { root: "/app", configFile: false, logLevel: "error" })).module; process.env.NODE_ENV = "production";
const made = async (name, options) => { mkdirSync(join(tmp, name)); cpSync("/app/quizzes/rivers/questions.md", join(tmp, name, "questions.md")); if (options) writeFileSync(join(tmp, name, "quiz.ts"), `export default ${JSON.stringify(options)};\n`);
  const out = join(tmp, name + "-built"); await build({ ...await configFor(name, "hooks", tmp), configFile: false, logLevel: "error", build: { ...(await configFor(name, "hooks", tmp)).build, outDir: out } }); return out; };

await part("alone", async () => { const out = await made("alone"); ok("a quiz for one has no organiser's page", existsSync(join(out, "index.html")) && !existsSync(join(out, "organiser.html")) && !readdirSync(join(out, "assets")).some(f => /organiser/.test(f))); });

await part("together", async () => {
  const out = await made("together", { options: { together: true }, page: { colour: "#123a5a" } }); writeFileSync(join(out, "config.js"), 'const API="http://localhost:9";\n');
  const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }, s = createServer((q, r) => { const f = join(out, decodeURIComponent(q.url.split("?")[0])); if (f.includes("..") || !existsSync(f) || !extname(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[extname(f)] ?? "text/plain" }); r.end(readFileSync(f)); }); await new Promise(r => s.listen(0, "127.0.0.1", r));
  const desk = { now: Date.now(), round: "r", start: null, state: "closed", count: 1, places: [], villages: [], recent: [], spins: [], key: true, screens: 4, lobby: 0, started: 2, typed: [], entries: [{ id: "P0001", name: "Asha", village: "", answers: "A".repeat(8), at: Date.now(), helped: 0, score: 9, rank: 1, built: 8, right: 1, sun: 0, own: 2 }] }, asked = [];
  const p = await phone(null, { name: "plain" }); await p.routeWebSocket(/\/api\?desk/, w => w.onMessage(m => { for (const c of JSON.parse(m)) { asked.push(c.do); w.send(JSON.stringify({ re: c.id, ok: { ...desk, now: Date.now(), ...(c.do === "login" && { pass: "s:" + "0".repeat(64) }) } })); } }));
  await p.goto(`http://localhost:${s.address().port}/organiser.html`); await p.locator("#login").waitFor(); ok("the title is the quiz's own", await p.title() === "Rivers of India · Organiser" && await p.locator("#title").textContent() === "Rivers of India · Organiser"); ok("the colour too", await p.evaluate(() => getComputedStyle(document.body).backgroundColor) === "rgb(18, 58, 90)");
  await p.fill("#pin", "anything"); await p.click("#login button"); await p.locator("#desk").waitFor(); ok("three tabs, three numbers", (await p.locator("#tabs button").allTextContents()).join() === "Run,Wheels,Steps" && await p.locator("#facts span").count() === 3);
  ok("closed: reveal comes next", await p.locator('.acts .go:visible').getAttribute("data-do") === "reveal" && (await p.locator("#hint").textContent()).includes("until the reveal")); await pic(p, "plain-run"); await p.click('[data-to="wheels"]'); await pic(p, "plain-wheels");
  const text = readdirSync(join(out, "assets")).filter(f => /^organiser/.test(f)).map(f => readFileSync(join(out, "assets", f), "utf8")).join("") + readFileSync(join(out, "organiser.html"), "utf8") + await p.evaluate(() => document.body.innerText); const odd = text.match(/sun wheel|sun spin|village cup|konark|chaka|[\u0b00-\u0b7f]+/gi); ok("nothing of another quiz or of options that are off", !odd, [...new Set(odd)].join()); s.close();
});
await end();
