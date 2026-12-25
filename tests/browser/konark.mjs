// Konark played through in demo mode, only by tapping: gate, courtyard, all 24 questions, half-way, second chances, sending, temple, Sun wheel, race, own wheel.
import { PORT, Z, at, end, ok, part, phone, pic } from "./kit.mjs";
const N = 24, URL = at(process.env.QUIZ_AT || PORT.dev), TWICE = [7, 14, 16, 20], od = n => String(n).replace(/\d/g, c => "୦୧୨୩୪୫୬୭୮୯"[c]);
const PLAN = Array.from({ length: N }, (_, q) => (q * 7 + (q >> 2)) % 4), seen = (p, s, timeout = 9000) => p.waitForSelector(s, { timeout });
await part("whole game", async () => {
  const p = await phone(null, { name: "whole", trace: false }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: 'const API="";' }));
  await p.addInitScript(() => { localStorage.setItem("chaka-voice", '""'); window.lines = []; addEventListener("DOMContentLoaded", () => new MutationObserver(() => { const s = document.getElementById("say"); if (s && !s.hidden && lines.at(-1) !== s.textContent) lines.push(s.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] })); });
  await p.goto(URL); await seen(p, "#enter"); await p.tap("#enter", { force: true }); await p.waitForSelector("#gate", { state: "hidden", timeout: 9000 }); ok("through the gate into the courtyard (GATE-1, LOB-1)", await p.locator("#lobform").isVisible());
  await p.tap("#lchips button"); const name = await p.inputValue("#lname"); await p.tap("#lobjoin"); await seen(p, "#qpanel"); ok("with a game tag as the name, straight into the first question", name.split(" ").length === 2 && await p.locator("#qn").textContent() === "୧");
  const kept = [], halves = [], pace = [];
  for (let q = 0; q < N; q++) {
    await p.waitForFunction(n => document.getElementById("qn").textContent === n, od(q + 1), { timeout: 12000 }); const t = Date.now(); await seen(p, "#opts:not(.wait)"); pace.push(Date.now() - t);
    await p.tap(`#opts [data-a="${PLAN[q]}"]`);
    if (q === 11 || q === 17) { await seen(p, "#half:not([hidden])"); halves.push([q + 1, await p.locator("#halft").textContent()]); await Z(700); await pic(p, `half-${q + 1}`); await p.touchscreen.tap(180, 560); await p.waitForSelector("#half", { state: "hidden" }); }
    if (TWICE.includes(q + 1)) { await seen(p, "#next.call", 30000); kept.push([q + 1, await p.locator("#next").textContent()]); await Z(1500); ok(`question ${q + 1} waits for the second decision (TWICE)`, await p.locator("#qn").textContent() === od(q + 1)); if (q + 1 === 14) { await p.tap('#opts [data-a="0"]'); await Z(200); } if (await p.locator("#next.call").count()) await p.tap("#next"); }
    if (q === 5) { const n = await p.evaluate(() => JSON.parse(localStorage["chaka-draft"]).filter(x => x !== null).length); ok("a quarter is on the phone", n === 6); }
  }
  ok("each question is carved in within about 2.5 s, none at once (PLAY-1)", pace.every(x => x > 1200 && x < 4000), pace.join()); ok("half-way moments at 12 and 18 (PLAY-6)", halves.length === 2 && halves[0][1] !== halves[1][1], JSON.stringify(halves)); ok("second chances on 7, 14, 16 and 20 only", kept.map(k => k[0]).join() === "7,14,16,20" && kept.every(k => /ରଖନ୍ତୁ/.test(k[1])), JSON.stringify(kept));
  const said = await p.evaluate(() => lines); ok("the wheel invited to spin on the way (PLAY-8)", said.some(s => /ଟିପନ୍ତୁ|ଟିପି/.test(s)), said.join(" | ")); ok("no word of right or wrong, no English, no emoji", !/[A-Za-z]|ଭୁଲ|\p{Extended_Pictographic}/u.test(said.join(" ")), said.join(" | "));
  await seen(p, "#ready:not([hidden])", 12000); await Z(800); await pic(p, "ready"); const draft = await p.evaluate(() => JSON.parse(localStorage["chaka-draft"])); ok("all 24 answers are on the wheel, the changed one changed", draft.every((a, q) => a === (q === 13 ? 0 : PLAN[q])), draft.join(""));
  await p.tap("#rollbtn"); await seen(p, "#roll:not([hidden])"); ok("one tap sends it, no second form (END-1)", !await p.locator("#who").isVisible()); ok("the Sun wheel is told with one of the own answers (END-2)", /ପ୍ରଶ୍ନ [୦-୯]+ରେ “[କଖଗଘ]”/.test(await p.locator("#rollsun").textContent())); await Z(3500); await pic(p, "sent");
  await p.tap("#torath"); await p.waitForFunction(() => document.getElementById("count").textContent === "୧୦", null, { timeout: 9000 }); await Z(1200); ok("the wheel is in the temple, with garland and name", await p.locator("#marks text").textContent() === name); await pic(p, "temple");
  await p.tap('nav [data-v="board"]'); await seen(p, "#villages li"); await p.evaluate(() => scrollTo(0, 9999)); await p.tap("#tosun"); await seen(p, "#sunspin"); await p.tap("#sunspin"); await p.waitForFunction(() => /^ପ୍ରଶ୍ନ/.test(document.getElementById("sunsay").textContent.trim()), null, { timeout: 12000 }); await Z(300); await pic(p, "sun");
  await p.evaluate(() => scrollTo(0, 9999)); await p.tap("#reveal"); await seen(p, "#mine .mycard", 20000); ok("the race has a winner and awards", /ଜିତିଲେ/.test(await p.locator("#racetitle").textContent()) && await p.locator("#awards div").count() > 0); await pic(p, "winners");
  await p.locator("#mine .mycard").evaluate(e => e.click()); await seen(p, "#own:not([hidden])"); ok("the own wheel with all 24 questions", await p.locator("#ownlist li").count() === N && await p.locator("#ownname").textContent() === name);
  const b = await p.locator("#ownwheel").boundingBox(); await p.touchscreen.tap(b.x + b.width / 2 + b.width * .35, b.y + b.height / 2); await Z(900); ok("a tap on a spoke brings its question", await p.locator("#ownlist li").nth(6).evaluate(e => e.classList.contains("lit"))); await pic(p, "own-spoke");
  await p.tap('nav [data-v="lobby"]'); await Z(300); ok("the next person can play", await p.locator("#lobform").isVisible());
});
await part("without motion", async () => {
  const p = await phone(null, { name: "calm", reducedMotion: "reduce" }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: 'const API="";' })); await p.goto(URL); await seen(p, "#enter"); const t = Date.now(); await p.tap("#enter", { force: true }); await p.waitForSelector("#gate", { state: "hidden" }); ok("without motion the gate opens at once", Date.now() - t < 1500, String(Date.now() - t));
  await p.goto(URL + "/#/konark"); await p.reload(); await seen(p, "#konark:not([hidden])"); await p.tap("#add"); await p.waitForFunction(() => document.getElementById("count").textContent === "୧୦", null, { timeout: 4000 }); ok("and a wheel is in its place at once", true);
});
await end();
