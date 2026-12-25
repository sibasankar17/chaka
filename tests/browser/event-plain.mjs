// The game together belongs to the framework: a quiz that brings only questions and switches the options on gets lobby, draw, race and
// everybody's page in plain dress and in English. Without groups and draw nothing of them is left. Demo mode, no server. LIMIT=300.
import { build, runnerImport } from "vite";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { Z, end, ok, part, phone, pic } from "./kit.mjs";

const tmp = mkdtempSync(join(tmpdir(), "plain-")), { configFor } = (await runnerImport("/app/tools/plugin.ts", { root: "/app", configFile: false, logLevel: "error" })).module; process.env.NODE_ENV = "production";
const RIGHT = [1, 0, 1, 0, 2, 0, 1, 2], N = 8, TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
async function made(name, options) {
  mkdirSync(join(tmp, name)); cpSync("/app/quizzes/rivers/questions.md", join(tmp, name, "questions.md")); writeFileSync(join(tmp, name, "quiz.ts"), `export default ${JSON.stringify({ options })};\n`);
  const out = join(tmp, name + "-built"), c = await configFor(name, "hooks", tmp); await build({ ...c, configFile: false, logLevel: "error", build: { ...c.build, outDir: out } });
  const s = createServer((q, r) => { let f = join(out, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; if (f.includes("..") || !existsSync(f) || !extname(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[extname(f)] ?? "application/octet-stream" }); r.end(readFileSync(f)); });
  await new Promise(r => s.listen(0, "127.0.0.1", r)); return { out, s, url: `http://localhost:${s.address().port}/` };
}
/** Words of another quiz, or of options that are off, in what is shown. */
const odd = (s, more = "") => [...new Set(s.match(new RegExp("wheel|spoke|konark|chaka|temple|undefined|\\[object|[\\u0b00-\\u0b7f]+" + more, "gi")) ?? [])].join();
const text = (p, s) => p.locator(s).evaluate(e => e.innerText.replace(/\s+/g, " ").trim()), on = (p, s, timeout = 6000) => p.locator(s).waitFor({ state: "visible", timeout }).then(() => true, () => false);
const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function through(name, options) {
  const { out, s, url } = await made(name, options), p = await phone(url, { name }), seen = [], look = async n => { seen.push(await p.evaluate(() => document.body.innerText)); await pic(p, `${name}-${n}`); ok(`${n}: nothing is wider than the phone`, await fits(p)); };
  await p.tap("#enter", { force: true }); await p.locator("#gate").waitFor({ state: "hidden", timeout: 9000 }); ok("the lobby asks who is there", await p.locator("#lobform").isVisible() && await p.locator("#lvill").count() === (options.groups ? 1 : 0)); await look("1-lobby");
  if (options.groups) await p.tap("#lchips button"); await p.fill("#lname", "Asha"); await p.tap("#lobjoin"); if (await p.locator("#lobby").isVisible()) await p.tap("#startbtn"); await on(p, "#qpanel");
  for (let i = 0; i < N; i++) { await p.waitForFunction(i => document.getElementById("qn").textContent === String(i + 1) && document.querySelector("#opts:not(.wait)"), i, { timeout: 9000 }); if (!i) await look("2-question"); await p.tap(`#opts [data-a="${RIGHT[i]}"]`); await Z(400); if (i < N - 1 && await p.evaluate(i => document.getElementById("qn").textContent === String(i + 1), i)) await p.tap("#next"); }
  await p.locator("#rollbtn").waitFor({ timeout: 9000 }); await look("3-ready"); await p.tap("#rollbtn"); ok("the answers are sent", await on(p, "#roll")); ok("the draw is told only if there is one", await p.locator("#rollsun").count() === (options.sunwheel ? 1 : 0)); await Z(600); await look("4-sent");
  await p.tap("#torath"); ok("then the plain page with everybody (default place)", await on(p, "#place") && await text(p, "#count") === "10" && (await text(p, ".signs .you")) === "Asha"); await look("5-place");
  await p.tap('[data-v="board"]'); await Z(1000); ok("groups only if there are any", await p.locator("#villages").count() === (options.groups ? 1 : 0)); ok("points for what there is", await p.locator(".how > span").count() === (options.sunwheel ? 3 : 2)); await look("6-board");
  return { out, s, p, seen, look };
}

await part("all-options", async () => {
  const { s, p, seen, look } = await through("full", { together: true, sunwheel: true, groups: true, others: true });
  await p.tap("#tosun"); await p.tap("#sunspin"); await Z(2500); await look("7-draw-running"); await p.waitForFunction(() => /^Question [1-8], answer [A-D]/.test(document.getElementById("sunsay").innerText), null, { timeout: 9000 }); ok("the draw stops on a question and one of its answers", true); await look("8-drawn");
  await p.tap("#reveal"); ok("the race", await on(p, "#race")); await Z(5000); await look("9-race"); await p.waitForFunction(() => /won!$/.test(document.getElementById("racetitle").innerText), null, { timeout: 12000 }); await Z(1000); await look("10-winners"); await p.tap("#mine .mycard, #lanes .mycard").catch(() => {}); await Z(500); await look("11-own");
  const w = odd(seen.join("\n")); ok("nowhere a word of Konark", !w, w); s.close();
});
await part("only-together", async () => {
  const { out, s, seen } = await through("bare", { together: true }); const w = odd(seen.join("\n"), "|the draw|village|\\bgroup"); ok("nowhere a word of Konark, of groups or of a draw", !w, w);
  const files = readdirSync(join(out, "assets")), css = files.filter(f => f.endsWith(".css")).map(f => readFileSync(join(out, "assets", f), "utf8")).join(""); ok("the draw is not even in the files", !files.some(f => /Drawn/.test(f)) && !/#sunsay/.test(css)); s.close();
});
await end();
