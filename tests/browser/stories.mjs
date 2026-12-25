// Stories, second chance, words for somebody in a hurry, and the help clock: played on Konark in demo mode, because it has the voices.
// The rules in brackets are those of the spec.
import { PORT, Z, at, end, ok, part, phone, pic } from "./kit.mjs";
const URL = at(process.env.QUIZ_AT || PORT.app) + "/#/build", N = 24;      // the built page: the hot-reload page starts again whenever somebody saves a file
/** A phone in the middle of a game: `draft` is what was answered, `cur` the question on show (0 = first). The voice can be asked what it is saying. */
async function playing(name, { draft = [], cur = 0, ...kept } = {}) {
  const p = await phone(null, { name }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: "const API=\"\";" })); const all = [...draft, ...Array(N).fill(null)].slice(0, N);
  await p.addInitScript(({ all, cur, kept }) => {
    if (!sessionStorage.begun) { sessionStorage.begun = 1; for (const [k, v] of Object.entries({ draft: all, at: cur, ...kept })) localStorage.setItem("chaka-" + k, JSON.stringify(v)); }
    const Own = window.Audio; window.Audio = function (...a) { return window.player = new Own(...a); };
    window.said = []; addEventListener("DOMContentLoaded", () => setInterval(() => { if (!window.player) return; const f = !player.paused && !player.muted && player.dataset.file; if (f && said.at(-1) !== f) said.push(f); if (!f && said.at(-1)) said.push(""); }, 30));
  }, { all, cur, kept });
  await p.goto(URL); await p.waitForSelector("#qpanel"); await p.waitForFunction(() => window.player && window.said); await p.waitForSelector("#opts:not(.wait)"); await Z(1200); return p;
}
const say = p => p.evaluate(() => document.getElementById("say").hidden ? "" : document.getElementById("say").textContent), voice = p => p.evaluate(() => player.paused ? "" : player.dataset.file);
const heard = (p, re, timeout = 6000) => p.waitForFunction(re => said.some(f => new RegExp(re).test(f)), re, { timeout }).then(() => true, () => false);
const number = p => p.evaluate(() => document.querySelector(".spoke text[font-size='36']")?.closest(".spoke").dataset.q).then(q => +q + 1);
const question = (p, n, timeout = 9000) => p.waitForFunction(n => document.querySelector(".spoke text[font-size='36']")?.closest(".spoke").dataset.q === String(n - 1), n, { timeout });
const answer = (p, a) => p.tap(`#opts [data-a="${a}"]`), telling = p => p.waitForFunction(() => /\/\d\d$/.test(player.dataset.file) && !player.paused && player.currentTime > .5, null, { timeout: 12000 });
const tapHub = async p => { const [x, y] = await p.evaluate(() => { const b = document.getElementById("wheelbox").getBoundingClientRect(); return [b.left + b.width / 2, b.bottom - 14]; }); await p.touchscreen.tap(x, y); };

// two phones at a time: each keeps all voices and pictures
const both = list => Promise.all(list.map(([name, run]) => part(name, run)));
await both([
["story", async () => {
  const p = await playing("story"); await p.tap("#leaf"); await telling(p); ok("a tap tells the story by voice and text (STO-1)", await voice(p) === "f/01" && await p.locator("#leaf.on.now").count() === 1); ok("it lights a lamp on its spoke (STO-5)", await p.locator('#spin .spoke[data-q="0"] .rimlamp').count() === 1);
  await tapHub(p); await Z(200); ok("the wheel is locked, and the header says why (STO-2)", await number(p) === 1 && !!await say(p) && await voice(p) === "f/01" && await p.locator("#wheelbox.told").count() === 1, await say(p)); await pic(p, "story-told");
  const b = await p.locator("#wheelbox").boundingBox(), cdp = await p.context().newCDPSession(p), touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === null ? [] : [{ x, y: b.y + 30 }] });
  await touch("touchStart", 150); for (let x = 156; x < 280; x += 8) { await touch("touchMove", x); await Z(16); } await touch("touchEnd", null); await Z(300); ok("nor can it be dragged (STO-2)", await number(p) === 1 && await voice(p) === "f/01");
  const t = await p.evaluate(() => player.currentTime); await p.tap("#next"); ok("leaving asks first (STO-3)", await heard(p, "wait\\d") && await number(p) === 1); await telling(p); ok("then the story goes on from there (STO-3)", await p.evaluate(t => player.currentTime > t - 1.5, t));
  await p.tap("#next"); await question(p, 2); ok("the second time it lets go, with a word (STO-3)", await heard(p, "cut1")); await p.waitForSelector("#opts:not(.wait)"); await Z(1200);
  await p.tap("#leaf"); await telling(p); await p.tap("#leaf"); await Z(200); ok("tapped again it stops (STO-1)", await voice(p) === ""); await p.tap("#leaf"); await telling(p); ok("and again: from the start (STO-1)", await p.evaluate(() => player.currentTime < 2.5));
  await p.evaluate(() => { player.currentTime = player.duration - .4; }); await p.waitForFunction(() => player.paused || player.ended); await Z(1200); ok("the words stay for two seconds (STO-4)", await p.locator("#leaf.on").count() === 1); await p.waitForSelector("#leaf:not(.on)", { timeout: 3500 }); ok("then the picture comes back (STO-4)", true);
  await p.tap("#leaf"); await telling(p); await answer(p, 1); ok("an answer in the middle of the story gets a word (STO-3)", await heard(p, "know\\d")); await question(p, 3); ok("and the next question comes", true);
}],
["second", async () => {
  const p = await playing("second", { draft: [0, 1, 2, 3, 0, 1], cur: 6 }); const next = await p.locator("#next").textContent(); await p.tap("#leaf"); await Z(300); ok("here the answer comes before the story (TWICE-1)", await p.locator("#leaf.on").count() === 0 && !!await say(p)); await Z(2900);
  await answer(p, 1); ok("then it says so (TWICE-1)", await heard(p, "/keep$") && await number(p) === 7); await telling(p); ok("and tells the story by itself (TWICE-1)", await voice(p) === "f/07"); await p.evaluate(() => { player.currentTime = player.duration - .4; });
  ok("at the end it asks: keep or change? (TWICE-2)", await heard(p, "keep2", 9000)); ok("next has become keep (TWICE-2)", await p.locator("#next.call").count() === 1 && await p.locator("#next").textContent() !== next); await pic(p, "second-chance"); await Z(5000); ok("and it waits (TWICE-2)", await number(p) === 7);
  await answer(p, 3); await question(p, 8); ok("changed, and on; next is next again", await p.locator("#next").textContent() === next && await p.evaluate(() => JSON.parse(localStorage["chaka-draft"])[6] === 3));
}],
]);
await both([
["letters", async () => {
  const p = await playing("letters", { voice: "" }); for (let q = 0; q < 3; q++) { await question(p, q + 1); await p.waitForSelector("#opts:not(.wait)"); await Z(1600); await answer(p, 1); if (q < 2) await question(p, q + 2, 15000); }
  await Z(200); ok("the third same letter: taken, with one gentle line (PLAY-5)", await p.evaluate(() => JSON.parse(localStorage["chaka-draft"])[2] === 1) && (await say(p)).length > 10, await say(p)); await Z(100); await answer(p, 2); await question(p, 4, 15000); ok("until the page turns another tap changes the answer (PLAY-2)", await p.evaluate(() => JSON.parse(localStorage["chaka-draft"])[2] === 2));
}],
["last", async () => {
  const p = await playing("last", { draft: Array.from({ length: 22 }, (_, q) => [0, 2, 1, 3][q % 4]), cur: 22, voice: "" }); await answer(p, 0); await question(p, 24); await Z(200); ok("the last question is announced", !!await say(p)); await p.waitForSelector("#opts:not(.wait)"); await tapHub(p); await Z(300); ok("the middle has nothing else to bring", await number(p) === 24);
  await answer(p, 1); await p.waitForSelector("#ready:not([hidden])"); await Z(400); await pic(p, "ready"); ok("the wheel is ready, and can still be changed", await p.locator("#again").isVisible() && await p.locator("#rollbtn").isVisible());
}],
]);
await both([
["help", async () => {
  const p = await playing("help"); await p.evaluate(() => { Math.random = () => .3; });      // the guess falls on the second answer, the longest
  const n = () => p.locator("#aidn").textContent(), a = await n(); await Z(2200); ok("the clock runs (HELP-1)", await n() !== a); await p.tap("#gear"); await Z(300); const b = await n(); await Z(1500); ok("not while the settings are open (HELP-1)", await n() === b); await p.tap("#prefsx");
  ok("somebody who stops is told of the story (HELP-3)", await heard(p, "/n1$", 32000) && await p.locator("#leaf.call").count() === 1); await p.waitForSelector("#opts .guess", { timeout: 30000 }); ok("after 40 s the wheel guesses, and says so (HELP-1)", await heard(p, "/n6$")); await Z(300); await pic(p, "guess");
  ok("the longest answer still fits beside the label", await p.evaluate(() => { const e = document.querySelector("#opts .guess"), f = e.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e.lastChild); return e.dataset.a === "1" && [...r.getClientRects()].every(t => { const m = (t.top + t.bottom) / 2, h = parseFloat(getComputedStyle(e).fontSize) * .6; return m - h >= f.top && m + h <= f.bottom && t.right <= f.right; }); }));      // the letters: a line of this font is taller than they are
  const g = await p.evaluate(() => +document.querySelector("#opts .guess").dataset.a); await answer(p, g); await Z(200); ok("taking the guess is remembered (HELP-2)", await p.evaluate(() => localStorage["chaka-helped"] === "[0]"));
}],
["auto", async () => {
  const p = await playing("auto", { auto: true, cur: 0 }); ok("a page just opened does not speak by itself", await voice(p) === ""); await p.tap("#next"); await question(p, 2); await telling(p); ok("switched on, stories come by themselves (STO-6)", await voice(p) === "f/02"); await p.tap("#gear"); await p.tap('[data-voice="m"]'); await telling(p); ok("a voice that is chosen speaks at once", await voice(p) === "m/02"); await p.tap("#mute"); await Z(200); ok("sound off is off", await voice(p) === "");
  await p.reload(); await p.waitForSelector("#qpanel"); ok("and is never remembered (5.8)", await p.evaluate(() => document.getElementById("mute").getAttribute("aria-checked") === "true" && document.querySelector('[data-voice="m"]').getAttribute("aria-pressed") === "true"));
}],
]);
await end();
