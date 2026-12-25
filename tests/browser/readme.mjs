// Follows README.md word for word, from an empty folder to a playing quiz: every command and every file is read out of it.
// Only one thing differs: "git clone" brings this checkout, not the one on the web. And QUIZ_PORT, because 5173 is taken here.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { Z, end, ok, part, phone, pic } from "./kit.mjs";

const HERE = process.cwd(), readme = readFileSync(join(HERE, "README.md"), "utf8"), empty = mkdtempSync(join(process.env.HOME, "readme-")); let cwd = empty, port = 5190;
const blocks = [...readme.matchAll(/^```(\w+)\n([\s\S]*?)^```/gm)].map(m => ({ kind: m[1], text: m[2] })), file = kind => blocks.find(b => b.kind === kind).text;
const lines = blocks.filter(b => b.kind === "sh").flatMap(b => b.text.trim().split("\n")), left = new Set(lines);
/** The one line of the README that holds these words. */
const line = words => { const l = lines.filter(x => x.includes(words)); if (l.length !== 1) throw Error(`${l.length} lines of the README hold “${words}”`); left.delete(l[0]); return l[0]; };
const running = new Set(); process.on("exit", () => { for (const c of running) try { process.kill(-c.pid, "SIGKILL"); } catch {} rmSync(empty, { recursive: true, force: true }); });
function start(command) {
  const c = spawn("bash", ["-c", command], { cwd, detached: true, env: { ...process.env, QUIZ_PORT: String(++port), FORCE_COLOR: "0", NO_COLOR: "1" } }); running.add(c); c.said = "";
  for (const s of [c.stdout, c.stderr]) s.on("data", d => { c.said += d; }); c.over = new Promise(r => c.on("close", code => { running.delete(c); r(code); })); return c;
}
/** Runs a command to its end and shows what it said. */
async function run(command, expected = 0) { const c = start(command), code = await c.over; console.log(`     $ ${command}\n${c.said.trim().split("\n").slice(-8).map(l => "       " + l).join("\n")}`); ok(`${command} -> ${expected}`, code === expected, `it gave ${code}`); return c.said; }
/** Starts a command that goes on, and gives the address it shows. */
async function shown(command) {
  const c = start(command); let ended = null; void c.over.then(x => { ended = x; });
  for (let i = 0; i < 300 && ended === null; i++) { const m = c.said.match(/http:\/\/localhost:\d+\S*/); if (m) { console.log(`     $ ${command}\n       ${m[0]}`); return { url: m[0], stop: async () => { process.kill(-c.pid, "SIGINT"); await Promise.race([c.over, Z(4000)]); return !running.has(c); } }; } await Z(100); }
  throw Error(`${command} shows no address: ${c.said.slice(-600)}`);
}

const md = file("markdown"), asked = md.split(/^\d+\. /m).slice(1).map(q => { const answers = [...q.matchAll(/^- (.*)$/gm)].map(m => m[1]); return { ask: q.split("\n")[0], answers: answers.map(a => a.replace(/ \*$/, "")), right: answers.findIndex(a => a.endsWith(" *")), story: q.match(/^> (.*)$/m)?.[1] }; });
/** Plays the whole quiz by tapping, as somebody with a phone. */
async function play(p, name) {
  await p.tap("#enter"); await p.waitForSelector("#gate", { state: "hidden" });
  for (const [i, q] of asked.entries()) {
    await p.waitForFunction(n => { const h = document.getElementById("half"); if (h && !h.hidden) h.click(); return document.getElementById("qn").textContent === n; }, String(i + 1), { timeout: 15000 });
    await p.waitForSelector("#half", { state: "hidden" }); await p.waitForSelector("#opts:not(.wait)", { timeout: 6000 });
    const seen = await p.evaluate(() => [document.getElementById("qt").textContent, ...[...document.querySelectorAll("#opts .opt")].map(e => e.textContent)]);
    ok(`${name}: question ${i + 1} and its ${q.answers.length} answers are those of the README`, seen[0] === q.ask && seen.length === q.answers.length + 1 && q.answers.every((a, k) => seen[k + 1].includes(a)), seen.join(" | "));
    if (q.story) { await p.tap("#leaf"); await p.waitForFunction(t => document.getElementById("storyt").textContent === t, q.story); } else ok(`${name}: question ${i + 1} has no story`, !await p.locator("#hint").isVisible());
    await pic(p, `${name}-question-${i + 1}`); await p.tap(`#opts [data-a="${q.right}"]`);
  }
  await p.waitForSelector("#ready:not([hidden])", { timeout: 15000 }); await p.tap("#rollbtn"); await p.waitForSelector("#own:not([hidden])"); await Z(300); await pic(p, `${name}-result`);
  const said = await p.locator("#ownsay").textContent(); ok(`${name}: played to the end, ${asked.length} of ${asked.length} right`, said.includes(`${asked.length} of ${asked.length} right`), said);
}

let quiz;
await part("get", async () => {
  const clone = line("git clone"); ok("the first line brings the framework", /^git clone https:\/\/github\.com\/[\w-]+\/chaka\.git$/.test(clone), clone);
  cpSync(HERE, join(empty, "chaka"), { recursive: true, filter: f => !/\/(node_modules|dist|tmp|data|\.wrangler)$/.test(f) });
  cwd = join(empty, line("cd chaka").slice(3)); await run(line("npm install"));
});
await part("new", async () => {
  await run(line("-- new capitals")); quiz = join(cwd, "quizzes/capitals"); ok("the folder has one file", readdirSync(quiz).join() === "questions.md");
  await run(line("-- check capitals")); writeFileSync(join(quiz, "questions.md"), md);
});
await part("check", async () => {
  const said = await run(line("-- check capitals")); ok("check counts what is in the README", said.includes("capitals is all right: 3 questions, 2 stories"), said);
  writeFileSync(join(quiz, "questions.md"), md.replace("Paris *", "Paris")); const wrong = await run(line("-- check capitals"), 1), at = md.split("\n").findIndex(l => l.startsWith("1. ")) + 1;
  ok("a mistake is shown with file and line", wrong.includes(`quizzes/capitals/questions.md:${at}: `), wrong); writeFileSync(join(quiz, "questions.md"), md);
});
await part("dev", async () => {
  const s = await shown(line("-- dev capitals")), p = await phone(s.url, { name: "dev" }); await p.waitForSelector("#enter", { timeout: 20000 }); await pic(p, "dev"); ok("dev shows the quiz", (await p.locator("#gatet").textContent()) === "Capitals");
  await Z(500); writeFileSync(join(quiz, "questions.md"), md.replace("# Capitals", "# Big cities")); await p.waitForFunction(() => document.getElementById("gatet")?.textContent === "Big cities", null, { timeout: 8000 }); ok("saving questions.md changes the page at once", true);
  writeFileSync(join(quiz, "questions.md"), md); await p.waitForFunction(() => document.getElementById("gatet")?.textContent === "Capitals", null, { timeout: 8000 }); await p.close(); ok("Ctrl+C ends it", await s.stop());
});
await part("build", async () => {
  const s = await shown(line("-- build capitals --show")), p = await phone(s.url, { name: "build" }); await play(p, "build"); await p.close(); ok("Ctrl+C ends it too", await s.stop());
});
await part("host", async () => {
  const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }, dir = join(cwd, "dist/capitals"), asks = [];
  const h = createServer((q, r) => { const path = q.url.split("?")[0].replace(/^\/some\/folder\//, "") || "index.html", f = join(dir, path); asks.push(q.url); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[extname(f)] ?? "application/octet-stream" }); r.end(readFileSync(f)); });
  await new Promise(r => h.listen(0, "127.0.0.1", r)); const p = await phone(`http://localhost:${h.address().port}/some/folder/`, { name: "host", sw: "allow" });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.context().setOffline(true); await p.reload(); await play(p, "any web host, after the first visit without a signal"); await p.close(); h.close();
});
await part("quiz.ts", async () => { writeFileSync(join(quiz, "quiz.ts"), file("ts")); await run(line("-- build capitals --show").replace(" --show", "")); ok("quiz.ts of the README: its words are in the page", readdirSync(join(cwd, "dist/capitals/assets")).some(f => f.endsWith(".js") && readFileSync(join(cwd, "dist/capitals/assets", f), "utf8").includes("Let's go"))); });
/** A ZIP with files that are not packed. */
function zip(files) {
  const parts = [], list = []; let at = 0;
  for (const [path, data] of Object.entries(files)) {
    const name = Buffer.from(path), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50); c.writeUInt32LE(0x02014b50); for (const [b, o] of [[h, 18], [c, 20]]) { b.writeUInt32LE(data.length, o); b.writeUInt32LE(data.length, o + 4); b.writeUInt16LE(name.length, o + 8); }
    c.writeUInt32LE(at, 42); parts.push(h, name, data); list.push(c, name); at += 30 + name.length + data.length;
  }
  const l = Buffer.concat(list), e = Buffer.alloc(22), n = Object.keys(files).length; e.writeUInt32LE(0x06054b50); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(l.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, l, e]);
}
await part("voice", async () => {
  await run(lines.find(l => l.endsWith("-- voice capitals"))); left.delete(lines.find(l => l.endsWith("-- voice capitals")));
  const said = JSON.parse(readFileSync(join(cwd, "lines.json"), "utf8")); ok("lines.json holds both stories", said["01"] === asked[0].story && said["03"] === asked[2].story && !("02" in said));
  const clip = readFileSync(join(cwd, "quizzes/konark/public/snd/wood.mp3")); writeFileSync(join(cwd, "clips.zip"), zip(Object.fromEntries(Object.keys(said).map(k => [`voice/f/${k}.mp3`, clip]))));
  const got = await run(line("-- voice capitals clips.zip")); ok("every clip is brought in", got.includes(`${Object.keys(said).length} clips put into quizzes/capitals/public/voice/`), got);
  await run(line("-- build capitals --show").replace(" --show", "")); ok("and is in the finished page", existsSync(join(cwd, "dist/capitals/voice/f/01.mp3")));
});
ok("no command of the README was left out", !left.size || !!process.env.ONLY, [...left].join(" | "));
await end();
