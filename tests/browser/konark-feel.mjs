// What cannot be seen on a picture of Konark: every instrument, every voice, the clock that helps, the wheel under a finger. Version 1 and version 2 beside each other.
import { Z, end, ok, part } from "./kit.mjs";
import { all, carved, pair, playing, ready, say, some, tap } from "./konark-pair.mjs";

/** The page writes down every note it makes: which node starts when, and every value on the way. */
const listen = async p => p.addInitScript(() => {
  window.notes = []; const Real = window.AudioContext, r = x => Math.round(x * 1000) / 1000, now = () => window.theAc?.currentTime ?? 0;
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.theAc = this; } };
  for (const m of ["setValueAtTime", "exponentialRampToValueAtTime", "linearRampToValueAtTime"]) { const f = AudioParam.prototype[m]; AudioParam.prototype[m] = function (v, t) { notes.push(`${m[0]} ${r(v)} ${r(t - now())}`); return f.call(this, v, t); }; }
  for (const [C, what] of [[OscillatorNode, n => "tone " + r(n.frequency.value)], [AudioBufferSourceNode, n => `sound ${r(n.buffer?.duration ?? 0)} x${r(n.playbackRate.value)}`]]) { const f = C.prototype.start; C.prototype.start = function (t = 0, ...a) { notes.push(`${what(this)} at ${r(t - now())}`); return f.call(this, t, ...a); }; }
  window.spokenBlobs = new Map(); const make = URL.createObjectURL; URL.createObjectURL = b => { const u = make.call(URL, b); if (b instanceof Blob) spokenBlobs.set(u, b); return u; };
  window.theSounds = async () => window.sounds ?? (await import(performance.getEntriesByType("resource").map(e => e.name).find(u => /konark\/sounds/.test(u)))).sounds;      // a build with hooks shows them; the hot-reload page has a file of its own
  window.heardNow = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!this.muted) heardNow.push(this.src); return play.call(this); };
});
/** The clock of the sound runs on by some thousandths of a second while the notes are made. */
const alike = (x = "", y = "") => { const [a, b] = [x, y].map(s => s.split(" ")); return a.slice(0, -1).join() === b.slice(0, -1).join() && Math.abs(a.at(-1) - b.at(-1)) < .04; };
const NAMES = { note: "veena(4,0,.5)", knock: "knock(0,.4)", chisel: "chisel(0)", small: "gini(0,.12)", bell: "ghanta(.1,.14)", drum: "ge(0,.6)", call: "conch(.1)", done: "wheelDone()", nudge: "nudge()", blessing: "blessing()", race: "procession(11)" };
const ARGS = { note: [4, 0, .5], knock: [0, .4], chisel: [0], small: [0, .12], bell: [.1, .14], drum: [0, .6], call: [.1], done: [], nudge: [], blessing: [], race: [11] };

for (const recorded of [true, false]) await part(recorded ? "instruments" : "instruments without recordings", async () => {
  const both = await pair("sound", { hash: "#/konark", random: .5, first: async p => { await listen(p); if (!recorded) await p.route("**/snd/**", r => r.abort()); } }); if (!recorded) for (const p of both) p.errs.length = 0;
  await all(both, p => p.tap("header")); await Z(2500);
  for (const [name, old] of Object.entries(NAMES)) {
    const [a, b] = [await both[0].evaluate(old => { notes.length = 0; (0, eval)(old); return [...notes]; }, old), await both[1].evaluate(async ({ name, args }) => {
      const sounds = await theSounds(); notes.length = 0; sounds[name](...args); return [...notes]; }, { name, args: ARGS[name] })];
    ok(`${name}: the same sound, note for note (${a.length} steps)`, a.length > 0 && a.length === b.length && a.every((x, i) => alike(x, b[i])), `${a.length} -> ${b.length}: ${a.find((x, i) => !alike(x, b[i]))} -> ${b.find((x, i) => !alike(x, a[i]))}`); await Z(60);
  }
  ok("the recordings are used once they are there", await both[1].evaluate(async recorded => { const sounds = await theSounds(); notes.length = 0; sounds.knock(0, .4); return /^sound/.test(notes.join()) === recorded; }, recorded));
  if (!recorded) for (const p of both) p.errs = p.errs.filter(e => !/ERR_FAILED|Failed to load/.test(e));
});

/** Which clips were played: a clip is known by its size, for version 1 and 2 have the same files. */
const heard = p => p.evaluate(async () => { const l = []; for (const u of heardNow) l.push(spokenBlobs.get(u)?.size ?? (await (await fetch(u)).blob()).size); return l; });
await part("voices", async () => {
  const both = await playing("heardNow", some(4), 4, { random: .4, first: listen, keep: { voice: "f" } }); await carved(both); await ready(both);
  const step = async (name, run, ms) => { await all(both, p => p.evaluate(() => { heardNow.length = 0; })); await run(); await Z(ms); const [a, b] = await all(both, heard); ok(`${name}: the same voice says the same`, a.length > 0 && a.join() === b.join(), `${a} -> ${b}`); const [x, y] = await all(both, say); ok(`${name}: and the header the same`, x === y, `${x} -> ${y}`); };
  await step("story", () => tap(both, "#leaf"), 2500);
  await step("an answer in the middle of the story", () => tap(both, '#opts [data-a="1"]'), 1200);
  await all(both, p => p.waitForFunction(() => document.getElementById("qn").textContent === "୬", null, { timeout: 12000 })); await carved(both); await Z(1000);
  await step("an answer", () => tap(both, '#opts [data-a="2"]'), 1500);
  await all(both, p => p.waitForFunction(() => document.getElementById("qn").textContent === "୭", null, { timeout: 12000 })); await carved(both); await Z(1000);
  await step("the first answer of a second chance", () => tap(both, '#opts [data-a="0"]'), 2500);
});
await part("voice of a man", async () => {
  const both = await playing("man", some(11), 11, { random: .4, first: listen, keep: { voice: "m" } }); await carved(both); await ready(both);
  await all(both, p => p.evaluate(() => { heardNow.length = 0; })); await tap(both, '#opts [data-a="1"]'); await Z(4500); const [a, b] = await all(both, heard); ok("half: the same voice says the same", a.length > 0 && a.join() === b.join(), `${a} -> ${b}`);
});
await part("words on the way", async () => {
  const both = await playing("way", some(3), 3, { random: .4, first: listen, keep: { voice: "f" } }); await carved(both); await ready(both);
  const step = async (name, sel, ms = 1500, line = true) => { await all(both, p => p.evaluate(() => { heardNow.length = 0; })); await tap(both, sel); await Z(ms); const [[a, b], [x, y]] = [await all(both, heard), await all(both, say)]; ok(`${name}: the same line, spoken by the same voice`, (!!x || !line) && x === y && a.join() === b.join(), `${x} ${a} -> ${y} ${b}`); };
  await step("skipped", "#next"); await step("skipped again", "#next"); await step("a story", "#leaf", 2500, false); await step("next in the middle of a story asks to stay", "#next", 2500); await tap(both, "#leaf"); await Z(4500); await step("home in the middle of the questions", "#home");
});
await part("clock", async () => {
  // Both versions look once a second whether somebody has stopped, so the hint comes 25 to 26 s after the last touch, wherever that second falls. Both phones are therefore touched, and each is held against the rule.
  const both = await playing("clock", some(1), 1, { random: .4, keep: { voice: "" }, first: p => p.addInitScript(() => { window.came = {}; addEventListener("pointerdown", () => { came.touch = performance.now(); }, true); addEventListener("DOMContentLoaded", () => { const f = () => { const o = document.getElementById("opts"), s = document.getElementById("say"), t = performance.now(); if (o?.children.length) { if (!o.classList.contains("wait")) came.ready ??= t; if (came.touch && s && !s.hidden && s.textContent) came.hint ??= t; if (o.querySelector(".guess")) came.guess ??= t; } requestAnimationFrame(f); }; f(); }); }) });
  await carved(both); await Z(2500); ok("nothing is said before the touch", (await all(both, say)).every(t => !t)); await tap(both, "header");
  await all(both, p => p.waitForFunction(() => came.guess, null, { timeout: 60000 })); const t = await all(both, p => p.evaluate(() => [came.hint - came.touch, came.guess - came.ready].map(x => Math.round(x / 100) / 10)));
  ok("the hint comes 25 to 26 s after the last touch, in both (HELP-3)", t.every(x => x[0] >= 25 && x[0] <= 26.3), JSON.stringify(t));
  ok("the guess comes when it comes in version 1, after 40 s and its hopping (HELP-1)", Math.abs(t[0][1] - t[1][1]) <= 1 && Math.abs(t[1][1] - 41) < 1.5, JSON.stringify(t)); console.log("     seconds, hint after the touch and guess after the last answer is carved:", JSON.stringify(t));
});
await part("finger", async () => {
  const both = await playing("finger", some(2), 2, { keep: { voice: "" } }); await carved(both); await ready(both); const q = p => p.locator("#qn").textContent();
  const drag = async (from, to, steps = 12, hold = 0) => { await all(both, async p => { const b = await p.locator("#wheelbox").boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.width / 2 + 5, R = b.width * .42, at = a => [cx + R * Math.sin(a * Math.PI / 180), cy - R * Math.cos(a * Math.PI / 180)]; await p.mouse.move(...at(from)); await p.mouse.down(); for (let i = 1; i <= steps; i++) { await p.mouse.move(...at(from + (to - from) * i / steps)); await Z(16); } await Z(hold); await p.mouse.up(); }); };
  await drag(30, -15, 14, 200); await Z(1200); const slow = await all(both, q); ok("a finger turns the wheel by three spokes, and it rests on one (PLAY-3)", slow[0] === slow[1] && slow[1] === "୬", slow.join(" -> "));
  const turn = p => p.evaluate(() => +document.getElementById("spin").style.transform.match(/-?[\d.]+(?=deg)/)[0]); const rest = await all(both, turn); ok("exactly on a spoke", rest.every(r => Math.abs(r / 15 - Math.round(r / 15)) < .01) && rest[0] === rest[1], rest.join(" / "));
  await drag(20, -25, 5); await Z(2500); const fast = await all(both, turn); ok("let go with speed it runs on, slowly, and rests on a spoke", fast.every((r, i) => r < rest[i] - 15 && Math.abs(r / 15 - Math.round(r / 15)) < .01), fast.join(" / "));
});
await part("letters", async () => {
  const both = await playing("letters", some(2), 2, { keep: { voice: "" } }); await carved(both); await ready(both); const q = p => p.locator("#qn").textContent(), count = p => p.evaluate(() => JSON.parse(localStorage.getItem("chaka-draft") || "[]").filter(x => x !== null).length), letter = (q, a) => `#spin .spoke:nth-of-type(${q + 1}) [data-a="${a}"]`;
  const hit = (p, q, a) => p.evaluate(([q, a]) => { const e = document.querySelector(`#spin [data-q="${q}"][data-a="${a}"]`) || document.querySelector(`#spin [data-q="${q}"] [data-a="${a}"]`), b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, [q, a]); void letter;
  await all(both, async p => p.mouse.click(...await hit(p, 4, 1))); await Z(900); ok("a letter of a question nobody has read only brings that question (PLAY-3)", (await all(both, q)).every(x => x === "୫") && (await all(both, count)).every(n => n === 2), `${await all(both, q)} ${await all(both, count)}`);
  await carved(both); await all(both, async p => p.mouse.click(...await hit(p, 4, 1))); await Z(700); ok("of a question that has been read it answers (PLAY-3)", (await all(both, count)).every(n => n === 3), String(await all(both, count)));
});
await end();
