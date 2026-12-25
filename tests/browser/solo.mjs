// A quiz for one (rivers) from the entrance to the result, only by tapping, on four sizes of phone; and every rule of the question screen.
// The rules in brackets are those of the spec.
import { PORT, Z, at, end, ok, part, phone, pic } from "./kit.mjs";
const RIGHT = [1, 0, 1, 0, 2, 0, 1, 2], CHOICES = [3, 2, 4, 3, 4, 3, 2, 4], STORY = [1, 1, 1, 1, 1, 0, 1, 1], N = 8, URL = at(process.env.SOLO_PORT || PORT.rivers) + "/";
const say = p => p.locator("#say").textContent(), number = p => p.locator("#qn").textContent().then(Number);
const carved = p => p.waitForSelector("#opts:not(.wait)"), answer = (p, a) => p.tap(`#opts [data-a="${a}"]`);
const question = (p, n, timeout = 4000) => p.waitForFunction(n => document.getElementById("qn").textContent === String(n), n, { timeout });
/** From the entrance to the first question. */
async function enter(p) { await p.tap("#enter"); await p.waitForSelector("#gate", { state: "hidden" }); await p.waitForSelector("#qpanel"); }
/** How many tiles of the board are answered. */
const full = p => p.locator("#tiles .tile.full").count(), tile = q => `#tiles .tile[data-q="${q}"]`;

/** Everything on the question screen that has a place: where it is, and whether it holds what is in it. */
const measure = p => p.evaluate(() => {
  const $ = s => document.querySelector(s), box = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(v => Math.round(v * 10) / 10); }, bad = [], places = {};
  const parts = { header: $("header"), board: $("#build").firstElementChild, ask: $("#qpanel > .q"), leaf: $("#leaf"), row: $("#qpanel > .row") }; [...document.querySelectorAll("#opts .opt")].forEach((e, i) => { parts["answer" + i] = e; });
  const list = Object.entries(parts).map(([k, e]) => [k, box(e)]);
  for (const [k, b] of list) { places[k] = b.join(); if (b[0] < 0 || b[1] < 0 || b[2] > innerWidth + .5 || b[3] > innerHeight + .5) bad.push(`${k} is outside: ${b}`); if (b[2] - b[0] < 20 || b[3] - b[1] < 20) bad.push(`${k} is tiny: ${b}`); }
  for (const [i, [k, a]] of list.entries()) for (const [l, b] of list.slice(i + 1)) if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5) bad.push(`${k} and ${l} overlap: ${a} / ${b}`);
  // words stay inside their own box
  const inside = (name, e, frame) => { const r = document.createRange(); r.selectNodeContents(e); const f = frame.getBoundingClientRect(); for (const t of r.getClientRects()) if (t.width && (t.left < f.left - 1 || t.right > f.right + 1 || t.top < f.top - 3 || t.bottom > f.bottom + 3)) return bad.push(`the words of ${name} leave their box`); };
  inside("the question", $("#qt"), parts.ask); document.querySelectorAll("#opts .opt").forEach((e, i) => inside("answer " + i, e, e)); for (const id of ["prev", "next"]) inside(id, $("#" + id), $("#" + id));
  if (!$("#say").hidden) inside("the header line", $("#say"), $("header"));
  const d = document.documentElement; if (d.scrollHeight > innerHeight || d.scrollWidth > innerWidth || document.body.scrollHeight > innerHeight) bad.push(`the page scrolls: ${d.scrollWidth} x ${d.scrollHeight} in ${innerWidth} x ${innerHeight}`);
  if (innerHeight - box($("#qpanel"))[3] > 1) bad.push(`${innerHeight - box($("#qpanel"))[3]} px are empty under the panel`);
  return { bad, places };
});

const SIZES = [[320, 568], [360, 640], [375, 667], [412, 915]];
await part("play", () => Promise.all(SIZES.map(async ([w, h]) => {
  const p = await phone(URL, { w, h, name: "play" }), at = `${w} px`; await p.waitForSelector("#enter"); await pic(p, `play-${w}-1-start`);
  ok(`${at}: the entrance names the quiz and its size`, (await p.locator("#gatet").textContent()) === "Rivers of India" && (await p.locator("#gate p").textContent()).startsWith("8 questions."));
  await enter(p); let first = null; const bad = [], moved = [], marks = [];
  const look = async when => { const m = await measure(p); bad.push(...m.bad.map(b => `${when}: ${b}`)); first ??= m.places; for (const k in m.places) if (first[k] && first[k] !== m.places[k]) moved.push(`${when}: ${k} ${first[k]} -> ${m.places[k]}`); };
  for (let q = 0; q < N; q++) {
    await question(p, q + 1, 12000); await p.waitForSelector("#half", { state: "hidden", timeout: 9000 }); await carved(p); await Z(150); await look(`question ${q + 1}`); 
    ok(`${at}: question ${q + 1} has its answers`, await p.locator("#opts .opt").count() === CHOICES[q]);
    if (STORY[q]) { await p.tap("#leaf"); await p.waitForSelector("#leaf.on"); await look(`story ${q + 1}`); } else ok(`${at}: a question without a story keeps the place, quietly`, await p.locator("#leaf.none").isVisible() && !await p.locator("#hint").isVisible() && await p.locator("#storyt").textContent() === "");
    if ([0, 2, 5].includes(q)) await pic(p, `play-${w}-2-question-${q + 1}`);
    const a = q % 3 === 2 ? (RIGHT[q] + 1) % CHOICES[q] : RIGHT[q]; await answer(p, a);          // questions 3 and 6 wrong
    await p.waitForFunction(() => [...document.querySelectorAll("#opts .opt")].every(e => getComputedStyle(e).transform === "none"));      // no longer pressed in
    marks.push(await p.evaluate(([a, r]) => { const e = [...document.querySelectorAll("#opts .opt")]; return e[a].classList.contains("on") && e.findIndex(x => x.classList.contains("good")) === r; }, [a, RIGHT[q]]));
    await look(`answered ${q + 1}`); if (q === 2) await pic(p, `play-${w}-3-wrong`);
    if (q === 3 || q === 5) { await p.waitForSelector("#half:not([hidden])", { timeout: 5000 }); await Z(600); if (q === 3) { await Z(1800); await pic(p, `play-${w}-4-half`); } await p.tap("#half"); await p.waitForSelector("#half", { state: "hidden" }); }
  }
  ok(`${at}: nothing overlaps, scrolls or leaves its place in the box`, !bad.length, [...new Set(bad)].slice(0, 6).join(" | ")); ok(`${at}: nothing moves between questions`, !moved.length, moved.slice(0, 5).join(" | "));
  ok(`${at}: the right answer is shown at once, eight times (FW-5)`, marks.length === 8 && marks.every(Boolean), marks.join());
  await p.waitForSelector("#ready:not([hidden])", { timeout: 6000 }); await Z(700); await pic(p, `play-${w}-5-ready`); ok(`${at}: all is answered, nothing to change`, await full(p) === 8 && !await p.locator("#again").count());
  await p.tap("#rollbtn"); await p.waitForSelector("#own:not([hidden])"); await Z(300); await pic(p, `play-${w}-6-result`);
  const r = await p.evaluate(() => ({ say: document.getElementById("ownsay").textContent, lamps: document.querySelectorAll("#own .tile.marked").length, list: document.querySelectorAll("#ownlist li").length, good: document.querySelectorAll("#ownlist .ans.good").length, stories: document.querySelectorAll("#ownlist details").length, wide: document.documentElement.scrollWidth > innerWidth }));
  ok(`${at}: the result: 6 of 8 right, a mark for each, eight questions, their stories`, r.say === "6 of 8 right" && r.lamps === 6 && r.list === 8 && r.good === 8 && r.stories === 7 && !r.wide, JSON.stringify(r));
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await Z(200); await pic(p, `play-${w}-7-result-end`);
})));

await part("carving", async () => {
  const p = await phone(URL, { name: "carving" }); await p.waitForSelector("#enter"); await Z(3000); await enter(p); const t = Date.now();
  ok("nothing is carved before somebody sees it (PLAY-1)", await p.locator("#opts.wait").count() === 1); await p.evaluate(() => document.querySelector("#opts .opt").click()); await Z(100);
  ok("a tap before the answers are carved is not taken (PLAY-1)", await full(p) === 0); await carved(p); const took = Date.now() - t;
  ok("three answers take about two seconds (PLAY-1)", took > 1500 && took < 3200, took); await Z(500); ok("somebody new is told what to do", (await say(p)).startsWith("Read the question"), await say(p));
  await p.tap("#next"); await question(p, 2); ok("every skipped question gets a line (PLAY-7)", /^(Leaving this one|You skipped a question)/.test(await say(p)), await say(p)); const one = await say(p);
  await p.tap("#next"); await question(p, 3); ok("and never the same twice running (PLAY-7)", (await say(p)) !== one && !!await say(p));
  await p.tap("#prev"); await question(p, 2); await p.tap("#prev"); await question(p, 1); ok("once carved they stay", await p.locator("#opts.wait").count() === 0);
});

await part("board", async () => {
  const p = await phone(URL, { name: "board" }); await enter(p); await carved(p);
  ok("eight tiles and one that chooses, none too small for a finger", await p.evaluate(() => { const t = [...document.querySelectorAll("#tiles .tile")].map(e => e.getBoundingClientRect()); return t.length === 9 && t.every(b => b.width >= 40 && b.height >= 40); }));
  await p.tap(tile(1)); await question(p, 2); ok("a number brings its question (PLAY-3)", await full(p) === 0 && await p.locator(tile(1) + ".now").count() === 1); await carved(p); await answer(p, 0); await question(p, 3, 6000); ok("an answer colours its tile", await full(p) === 1 && await p.locator(tile(1) + ".a0").count() === 1);
  await p.tap(tile(1)); await question(p, 2); await answer(p, 1); await Z(200); ok("a shown answer is final, and the header says so", (await say(p)) === "This question is answered." && await full(p) === 1 && await p.locator('#opts .on[data-a="0"]').count() === 1, await say(p));
  await p.tap("#any"); await Z(300); ok("one tile brings any question, with a word (PLAY-4)", /question|Which one/.test(await say(p)) && await number(p) === 2, await say(p)); await Z(500); await pic(p, "board-choosing"); await p.tap(tile(0)); ok("meanwhile nothing else can be picked", await number(p) === 2);
  await p.waitForFunction(() => /Here is question/.test(document.getElementById("say").textContent), null, { timeout: 6000 }); const q = await number(p); ok("and it is an open one (PLAY-4)", q !== 2 && (await say(p)) === `Here is question ${q}!`, `question ${q}`);
  await carved(p); await p.tap("#leaf"); if (STORY[q - 1]) ok("a story leaves a dot on its tile (STO-5)", await p.locator(tile(q - 1) + ".marked").count() === 1);
});

await part("half", async () => {
  const p = await phone(URL, { name: "half" }); await enter(p);
  for (let q = 0; q < 2; q++) { await question(p, q + 1); await carved(p); await answer(p, RIGHT[q]); } await question(p, 3); await Z(200); ok("a quarter gets a word (PLAY-6)", (await say(p)) === "A quarter is done!", await say(p));
  await carved(p); await answer(p, RIGHT[2]); await question(p, 4, 9000); await carved(p); const t = Date.now(); await answer(p, 1); await Z(400); ok("first the right answer, then all answers (FW-5, PLAY-6)", !await p.locator("#half").isVisible() && (await say(p)) === "Right answer: A", await say(p));
  await p.waitForSelector("#half:not([hidden])"); const ms = Date.now() - t; ok("the right answer had its time", ms > 2500 && ms < 3700, ms); ok("half of the questions fills the screen (PLAY-6)", (await p.locator("#halft").textContent()) === "Half of the questions are answered!");
  await question(p, 5, 14000); ok("it goes on by itself (PLAY-6)", !await p.locator("#half").isVisible());
});

await part("keeping", async () => {
  const p = await phone(URL, { name: "keeping" }); await enter(p); await carved(p); await answer(p, 1); await question(p, 2); await p.reload(); await p.waitForSelector("#qpanel"); await Z(300);
  ok("a reload goes on at the same question", await number(p) === 2 && await full(p) === 1 && !await p.locator("#gate").isVisible());
  await p.tap("#home"); await p.waitForSelector("#gate:not([hidden])"); ok("home leads to the entrance (GATE-4)", true); await Z(900); await enter(p); await Z(300); ok("and back to the same question", await number(p) === 2);
  await p.goBack(); await p.waitForSelector("#gate:not([hidden])"); ok("so does the phone's Back button (GATE-4)", true); await Z(900); await enter(p);
  await p.tap("#gear"); await p.waitForSelector("#prefs:not([hidden])"); await Z(200); await pic(p, "prefs"); ok("the settings show only what this quiz has", await p.evaluate(() => !document.querySelector("[data-voice]") && !document.getElementById("stock") && !!document.getElementById("auto") && document.querySelector("main").inert));
  await p.tap("#auto"); await p.tap("#prefsx"); await p.waitForSelector("#prefs", { state: "hidden" }); await p.tap("#next"); await question(p, 3); await p.waitForSelector("#leaf.on"); ok("stories come by themselves once switched on (STO-6)", (await p.locator("#storyt").textContent()).startsWith("It begins near Nashik"));
  ok("nothing of an event is on the page (3.4)", await p.evaluate(() => !document.querySelector("nav, #lobby, #board, #roll, #who, #notice")));
  // to the end, and again
  await p.evaluate(() => localStorage.setItem("rivers-draft", JSON.stringify([1, 0, 1, 0, 2, 0, 1, null]))); await p.reload(); await p.waitForSelector("#qpanel"); await question(p, 8); await carved(p); await answer(p, 2); await p.waitForSelector("#ready:not([hidden])", { timeout: 6000 }); await p.tap("#rollbtn"); await p.waitForSelector("#own:not([hidden])");
  await p.tap(`#own .tile[data-q="2"]`); await Z(900); ok("a tap on a number of the result brings its question", await p.evaluate(() => { const e = document.querySelector("#ownlist .lit"), b = e?.getBoundingClientRect(); return !!e && [...e.parentNode.children].indexOf(e) === 2 && b.top >= 0 && b.top < innerHeight; }));
  await p.tap("#replay"); await p.waitForSelector("#build:not([hidden])"); await Z(200); ok("play again: an empty board at the first question", await number(p) === 1 && await full(p) === 0 && await p.locator("#opts.wait").count() === 1);
});
await end();
