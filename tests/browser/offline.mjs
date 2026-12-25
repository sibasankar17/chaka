// Weak signal (spec 8): Konark's production build with its server is visited once, then the network is gone. The page is opened again,
// all 24 questions are played with their stories told by voice, and the finished wheel is sent when the network comes back.
// Not run to the end yet: its only run (25 December) broke off in the first part. NEED="server prod" ENV="QUIZ_AT=8080" MEM=1800M LIMIT=480. Clips are told for a moment and then moved to their end, as in stories.mjs.
import { Z, end, ok, part, pic } from "./kit.mjs";
import { GAME, N, Organiser, W, enter, guest, kept, mine, od, on, say, text, until } from "./event-kit.mjs";
import { runnerImport } from "vite";

const { module: { loadQuiz } } = await runnerImport("/app/tools/load.ts", { configFile: false, logLevel: "error" }), { quiz } = await loadQuiz("konark");
const CLIPS = quiz.voices.clips, TWICE = quiz.options.twice, PLAN = Array.from({ length: N }, (_, q) => (q * 5 + (q >> 1)) % 4), LETTERS = PLAN.map(a => "ABCD"[a]).join("");
const org = await Organiser.here(); await org.fresh(); await org.do("open");
/** From the next opening of the page on, the voice can be asked what it says and from where. */
const listen = p => p.addInitScript(() => {
  const Own = window.Audio; window.Audio = function (...a) { return window.player = new Own(...a); };
  window.told = []; addEventListener("DOMContentLoaded", () => setInterval(() => { const f = window.player && !player.paused && !player.muted && player.currentTime > 0 && player.dataset.file; if (f && told.at(-1)?.[0] !== f) told.push([f, player.src.split(":")[0]]); else if (!f && told.at(-1)?.[0]) told.push([""]); }, 30));
});
const boxes = p => p.evaluate(async () => { const n = {}; for (const k of await caches.keys()) n[k.replace(/-game-.*/, "-game")] = (await (await caches.open(k)).keys()).length; return n; });
const pictures = p => p.evaluate(async () => (await (await caches.open("chaka-art")).keys()).length), clips = async (p, v) => (await p.evaluate(async () => (await (await caches.open("chaka-voice")).keys()).map(r => new URL(r.url).pathname))).filter(u => u.includes(`/voice/${v}/`)).length;
const question = (p, n) => p.waitForFunction(n => document.getElementById("qn").textContent === n && !document.getElementById("build").hidden, od(n), { timeout: 15000 });
/** The story of question q is being told; then its last words. */
async function told(p, q, voice) {
  const file = `${voice}/${String(q + 1).padStart(2, "0")}`; await p.waitForFunction(f => player.dataset.file === f && !player.paused && player.currentTime > .4, file, { timeout: 14000 });
  const s = await p.evaluate(() => ({ long: player.duration, from: player.src.split(":")[0], text: document.getElementById("storyt").textContent, open: document.getElementById("leaf").classList.contains("on") }));
  await p.evaluate(() => { player.currentTime = player.duration - .3; }); await p.waitForFunction(f => player.ended || player.paused || player.dataset.file !== f, file); return s;
}
/** What failed on the page while there was no network, apart from calls to the game server. */
function failures(p) { const l = []; p.on("requestfailed", r => { if (!r.url().includes(":8787")) l.push(r.url().replace(GAME, "")); }); p.on("response", r => { if (!r.ok() && !r.url().includes(":8787")) l.push(r.status() + " " + r.url().replace(GAME, "")); }); return l; }

await part("whole game", async () => {
  // one visit: nothing is tapped, the page only lies there for a while
  const p = await guest("offline", { sw: "allow", trace: false }), t = Date.now();
  await until("everything kept", async () => await clips(p, "f") + await clips(p, "m") === 2 * CLIPS.length && await pictures(p) === quiz.pictures.more.length + quiz.pictures.story.length && (await boxes(p))["konark-game"] > 1, 60000);
  console.log(`     kept after ${((Date.now() - t) / 1000).toFixed(1)} s: ${JSON.stringify(await boxes(p))}`);
  ok("one visit keeps the page, both voices and all pictures (OFF-1, OFF-3)", await p.evaluate(() => !!navigator.serviceWorker.controller));

  const lost = failures(p); await listen(p); await p.net(false); await p.reload();
  ok("there really is no network", await p.evaluate(() => !navigator.onLine && fetch("robots-" + Math.random()).then(() => false, () => true))); lost.length = 0;
  ok("the page opens without a signal, at its entrance (OFF-1)", await on(p, "#enter")); await Z(700); await pic(p, "1-gate"); await enter(p);
  await say(p, "ନେଟୱାର୍କ ନାହିଁ", "ରାମପୁର"); await question(p, 1); ok("what the phone last heard is enough to begin (LATE-4)", await on(p, "#qpanel"));

  const stories = []; let voice = "f", halves = 0;
  for (let q = 0; q < N; q++) {
    await question(p, q + 1); await p.waitForSelector("#opts:not(.wait)", { timeout: 6000 }); const twice = TWICE.includes(q + 1), tap = () => p.tap(`#opts [data-a="${PLAN[q]}"]`);
    if (q === 12) { await p.tap("#gear"); await p.tap('[data-voice="m"]'); voice = "m"; await Z(300); await pic(p, "3-settings"); await p.tap("#prefsx"); }      // the other voice is on the phone too
    if (twice) await tap(); else await p.tap("#leaf");
    stories.push(await told(p, q, voice)); if (q === 2) await pic(p, "2-story");
    if (twice) { await p.waitForSelector("#next.call", { timeout: 12000 }); await p.tap("#next"); } else await tap();
    if (q === 11 || q === 17) { await on(p, "#half", 9000); await Z(700); await pic(p, `4-half-${q + 1}`); await p.touchscreen.tap(180, 560); halves++; }
  }
  await p.waitForSelector("#ready:not([hidden])", { timeout: 15000 }); await Z(500); await pic(p, "5-ready");
  ok("all 24 questions are played, and the answers are on the phone", (await kept(p, "draft")).join() === PLAN.join(), (await kept(p, "draft")).join(""));
  ok("24 stories with their words, each its own", stories.every((s, q) => s.open && s.text === quiz.questions[q].story) && new Set(stories.map(s => s.text)).size === N, stories.flatMap((s, q) => s.open && s.text === quiz.questions[q].story ? [] : [q + 1]).join());
  ok("each told by voice, from the phone, whole (OFF-3)", stories.every(s => s.from === "blob" && s.long > 4), stories.map(s => `${s.from} ${s.long}`).join());
  const lines = await p.evaluate(() => told.filter(([f]) => f)); ok("so were the words between the questions", lines.every(([, from]) => from === "blob") && lines.filter(([f]) => !/\/\d\d$/.test(f)).length > 10, JSON.stringify(lines)); ok("both half-way moments came", halves === 2);
  ok("nothing on the page was missing: no picture, no font, no clip", !lost.length, [...new Set(lost)].join(" "));

  await p.tap("#rollbtn"); ok("the wheel rolls off, and the phone says that it is kept (LATE-4)", await on(p, "#roll", 15000) && await text(p, "#late") === W.event.roll.kept); await Z(3000); await pic(p, "6-kept");
  await p.tap("#torath"); ok("a line says that it waits for a signal", await on(p, "#notice") && (await text(p, "#notice")).length > 8); await Z(600); await pic(p, "7-waits");
  ok("the server knows nothing of it yet", !(await org.entries()).length && (await kept(p, "outbox")).length === 1);
  await p.reload(); await p.waitForSelector("header"); ok("it is still there when the page is opened again without a signal (OFF-1, LATE-4)", (await kept(p, "outbox")).length === 1 && await p.locator("#konark").isVisible());

  await p.net(true); await until("the wheel on the server", async () => (await org.entries()).length > 0, 25000); await until("the reply", async () => (await mine(p)).length === 1); await Z(2500); const l = await org.entries();
  ok("the network is back: the wheel is sent by itself, once, with its own answers", l.length === 1 && l[0].answers === LETTERS && l[0].name === "ନେଟୱାର୍କ ନାହିଁ" && !l[0].guest, JSON.stringify(l.map(e => [e.name, e.answers]))); ok("and nothing waits any more", !(await kept(p, "outbox")).length && !await p.locator("#notice").isVisible()); await pic(p, "8-sent");
  const other = p.errs.filter(e => !/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/.test(e)); ok("no error besides the missing network", !other.length, other.slice(0, 4).join(" | ")); await p.context().close();
});

await part("clips missing", async () => {
  // a saving connection, and a phone from which the sounds have gone
  const p = await guest("missing", { sw: "allow", trace: false, kept: { me: { name: "ଅଧା", village: "ପୁରୀ" }, draft: [0, 1, 2, 3, 0, ...Array(19).fill(null)], at: 5 } }); await listen(p);
  await p.addInitScript(() => { Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g", addEventListener() {} } }); }); await until("the worker", () => p.evaluate(() => !!navigator.serviceWorker.controller), 15000);
  const asked = []; let now = 0, most = 0; const clip = r => /\/voice\//.test(r.url()); await p.evaluate(async () => { for (const k of ["chaka-voice", "chaka-art"]) await caches.delete(k); });
  p.on("request", r => { if (clip(r)) { asked.push(new URL(r.url()).pathname.match(/voice\/(.*)\.mp3/)[1]); most = Math.max(most, ++now); } }); for (const e of ["requestfinished", "requestfailed"]) p.on(e, r => { if (clip(r)) now--; });
  await p.reload(); asked.length = 0; await until("the chosen voice", async () => await clips(p, "f") === CLIPS.length, 40000); await Z(2500);
  ok("on a saving connection only the chosen voice is fetched (OFF-3)", await clips(p, "m") === 0 && asked.every(k => k.startsWith("f/")), `${await clips(p, "m")}`); ok("two at a time, in the order they are needed (OFF-3)", most <= 2 && asked.length > 20 && asked.every((k, i) => Math.abs(CLIPS.indexOf(k.slice(2)) - CLIPS.indexOf(asked[0].slice(2)) - i) <= 2), `${most} at a time: ${asked.slice(0, 12)}`);

  await p.evaluate(() => caches.delete("chaka-voice")); await p.net(false); await p.reload(); await enter(p); await question(p, 6); await p.waitForSelector("#opts:not(.wait)", { timeout: 6000 });
  await p.tap("#leaf"); await Z(600); ok("a missing story can still be read (OFF-6)", await p.locator("#leaf.on").count() === 1 && await text(p, "#storyt") === quiz.questions[5].story.replace(/\s+/g, " ").trim()); await pic(p, "9-no-clip"); ok("the voice does not hang", await p.evaluate(() => player.paused));
  await p.tap('#opts [data-a="1"]'); await question(p, 7); await p.waitForSelector("#opts:not(.wait)", { timeout: 6000 }); ok("and the next question comes without its sound (OFF-6)", true);
  await p.tap('#opts [data-a="2"]'); ok("the second chance asks to keep or change, without any clip (OFF-6, TWICE-2)", await on(p, "#next.call", 15000)); await p.tap("#next"); await question(p, 8); ok("and goes on", true);
  const other = p.errs.filter(e => !/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/.test(e)); ok("no error besides the missing network", !other.length, other.slice(0, 4).join(" | "));
});
await org.fresh([]); await end();
