// A whole event with the made-up key: three phones that are played by tapping, others without a page, and the organiser's commands.
// Lobby, countdown, questions, sending, the network cut while a wheel is on its way, Sun wheel, race, own wheel. NEED="server hooks" LIMIT=600 MEM=1800M.
// The parts build on one another; event-more.mjs has the rare cases, each by itself. The rules in brackets are those of the spec.
import { Z, end, ok, part, pic } from "./kit.mjs";
import { KEY, N, Organiser, Player, W, enter, guest, kept, mine, od, on, play, say, text, until } from "./event-kit.mjs";

const org = await Organiser.here(); await org.fresh();
const [a, b, c] = await Promise.all([["asha", "f", 360, 640], ["bina", "", 320, 568], ["chandu", "", 412, 915]].map(([name, voice, w, h]) => guest(name, { w, h, trace: false, kept: { voice } }))), all = [a, b, c];
const people = [["ଆଶା", "ରାମପୁର"], ["ବିନା", "ଗୋପାଳପୁର"], ["ଚନ୍ଦୁ", "ନୂଆଗାଁ"]];
// Asha knows a lot, Bina answers almost the same, Chandu always takes another letter
const not = (k, n = 1) => "ABCD"["ABCD".indexOf(k) + n & 3], ANSWERS = [[...KEY].map((k, q) => q % 6 === 5 ? not(k) : k), [...KEY].map((k, q) => q % 6 === 5 ? not(k) : q % 4 === 3 ? not(k, 2) : k), [...KEY].map(k => not(k, 3))].map(l => l.join(""));
const each = fn => Promise.all(all.map((p, i) => fn(p, i)));
/** Nothing on any of the three phones is wider than the phone. */
const fits = async where => { const l = await each(p => p.evaluate(() => [document.documentElement.scrollWidth, innerWidth].join("/"))); ok(`${where}: nothing is wider than the phone, on three sizes`, l.every(s => { const [a, b] = s.split("/").map(Number); return a <= b; }), l.join()); };

await part("lobby", async () => {
  await each(p => enter(p)); ok("the lobby asks for the village first (LOB-1)", await text(a, "#lobh") === W.event.lobby.which && await a.locator("#lobform").isVisible() && !await a.locator("nav").isVisible());
  ok("the villages in the organiser's order (LOB-2)", JSON.stringify(await a.locator("#lchips button").allTextContents()) === JSON.stringify(org.desk.places)); ok("more than fit: an arrow at the edge", await a.locator(".toright").first().isVisible()); await pic(a, "01-lobby-form");
  await a.fill("#lvill", "ram"); ok("typing in English letters narrows them (LOB-2)", (await a.locator("#lchips button").allTextContents()).join() === "ରାମପୁର", (await a.locator("#lchips button").allTextContents()).join()); await a.fill("#lvill", "ଗୋ"); ok("in Odia too", (await a.locator("#lchips button").allTextContents()).join() === "ଗୋପାଳପୁର"); await a.tap("#lchips button"); ok("a tap takes it", await a.inputValue("#lvill") === "ଗୋପାଳପୁର" && await a.locator("#lchips button").count() === 7);
  const tag = await a.inputValue("#lname"); ok("a game tag stands there already (LOB-1)", tag.split(" ").length === 2, tag); await a.tap("#lobform .retag"); ok("the small wheel brings another (LOB-1)", await a.inputValue("#lname") !== tag); await a.tap("#lname"); await a.keyboard.type("ଆଶା"); ok("typing replaces it (LOB-1)", await a.inputValue("#lname") === "ଆଶା", await a.inputValue("#lname"));
  await a.locator("#lobform .field button").first().tap(); ok("✕ clears the village", await a.inputValue("#lvill") === ""); await a.tap("#lobjoin"); ok("without a village nothing happens, and the phone says so in Odia", await a.locator("#lobform").isVisible() && await a.locator("#lvill").evaluate(e => e.validationMessage) === W.common.writeHere, await a.locator("#lvill").evaluate(e => e.validationMessage));
  await each((p, i) => say(p, ...people[i])); await until("three lamps", async () => (await a.locator("#lamps button").count()) === 3); ok("everybody is a lamp, the own one marked (LOB-3)", await text(a, "#lamps .you") === "ଆଶା" && (await text(a, "#lobcount")).startsWith("୩ "), await text(a, "#lobcount")); await pic(a, "02-lobby-lamps"); await fits("lobby"); await pic(b, "02-lobby-lamps-320");
  ok("name and village stand there", await text(a, "#lobname") === "ଆଶା" && (await text(a, "#lobme")).includes("ରାମପୁର") && await text(a, "#lobh") === W.event.lobby.ready); await a.locator("#lamps button").first().tap(); ok("a lamp rings", await a.locator("#lamps .ring").count() === 1);
  await a.tap("#lobedit"); ok("changing brings the form with the same name", await a.inputValue("#lname") === "ଆଶା" && await a.inputValue("#lvill") === "ରାମପୁର"); await until("two lamps", async () => (await b.locator("#lamps button").count()) === 2); await a.tap("#lobjoin"); await until("three again", async () => (await b.locator("#lamps button").count()) === 3);
  const d = await guest("link", { path: "/#/build" }); await Z(500); ok("no question before the start, not even by link (LOB-4)", await d.locator("#lobby").isVisible() && !await d.locator("#build").isVisible()); await d.close();
});

await part("countdown", async () => {
  await b.tap("#home"); await on(b, "#gate"); const at = Date.now() + 15000; await org.do("countdown", { at }); await on(a, "#cd"); const far = await text(a, "#cdt"); ok("the time that is left (GATE-2, LOB-5)", /^୦୦:୧[୦-୫]$/.test(far), far); await pic(b, "03-gate-countdown"); await pic(a, "04-countdown");
  await until("the last ten", () => a.locator("#cd.last").count(), 8000); ok("the last ten seconds stand large (LOB-5)", /^[୧-୯]$|^୧୦$/.test(await text(a, "#cdt")), await text(a, "#cdt")); await pic(a, "05-last-seconds");
  await until("the start", async () => (await a.evaluate(() => came.build)) && (await c.evaluate(() => came.build)), 20000); const [x, y] = [await a.evaluate(() => came.build), await c.evaluate(() => came.build)];
  ok("both phones in the lobby start at the same moment, at zero (LOB-4, EVT-3)", Math.abs(x - y) < 700 && x - at > 0 && x - at < 3500, `${x - at} and ${y - at} ms after zero`);
  ok("whoever stood at the entrance goes in by itself", await until("the third", () => b.evaluate(() => came.build), 12000)); await a.waitForSelector("#opts:not(.wait)", { timeout: 6000 }); await pic(a, "06-first-question");
});

await part("questions", async () => {
  await play(c, ANSWERS[2], { upTo: 4 }); await c.reload(); await on(c, "#build", 8000); await Z(300); ok("a reload goes on with the same wheel (LOB-6)", (await kept(c, "draft")).filter(x => x !== null).length === 4 && await c.locator("#build").isVisible());
  await c.tap("#home"); ok("in the lobby: go on, or start a new wheel (LOB-6)", await text(c, "#startbtn") === W.event.lobby.resume && await c.locator("#lobclear").isVisible()); await pic(c, "07-lobby-resume"); await c.tap("#lobclear"); ok("a new wheel asks once more (LOB-6)", await text(c, "#lobclear") === W.event.lobby.wipeSure && (await kept(c, "draft")).some(x => x !== null)); await c.tap("#lobclear");
  ok("the second tap clears it", !(await kept(c, "draft"))?.some(x => x !== null) && await text(c, "#startbtn") === W.event.lobby.start); await c.tap("#startbtn"); await on(c, "#qpanel");
  const t = Date.now(); await each((p, i) => play(p, ANSWERS[i])); console.log(`     three wheels played by tapping in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  for (const [i, p] of all.entries()) ok(`${people[i][0]}: every answer is on the wheel`, (await kept(p, "draft")).map(x => "ABCD"[x]).join("") === ANSWERS[i] && await p.locator("#ready").isVisible());
  const words = (await Promise.all(all.map(p => p.evaluate(() => said)))).flat(), o = W.others, like = [...o.same.flat().map(s => new RegExp("^" + s.replace("#", "[୦-୯]+") + "$")), ...o.nobody.map(s => new RegExp("^" + s + "$"))], told = words.filter(s => like.some(r => r.test(s)));
  ok("the header told how many others chose the same (PLAY-9)", told.length > 3 && told.some(s => !o.nobody.includes(s)), told.join(" | ") || words.slice(-9).join(" | ")); ok("in several wordings (PLAY-9)", new Set(told.map(s => like.findIndex(r => r.test(s)) % 3)).size > 1); await pic(a, "08-ready");
});

await part("sending", async () => {
  await a.tap("#rollbtn"); ok("one tap rolls the wheel, no second form (END-1)", await on(a, "#roll") && !await a.locator("#who").isVisible()); const s = await text(a, "#rollsun"), m = s.match(/ପ୍ରଶ୍ନ ([୦-୯]+)ରେ “(.)”/), q = m && [...m[1]].reduce((n, c) => n * 10 + "୦୧୨୩୪୫୬୭୮୯".indexOf(c), 0) - 1;
  ok("it tells the Sun wheel with one of the own answers (END-2)", !!m && "କଖଗଘ"["ABCD".indexOf(ANSWERS[0][q])] === m[2] && s.includes("+୧୦"), s); await Z(3400); await pic(a, "09-roll");
  // Bina: the wheel reaches the server, but the network is gone before the answer comes back
  b.cut.reply = true; await b.tap("#rollbtn"); ok("network cut while sending: kept on the phone (END-3)", await on(b, "#roll", 14000) && await text(b, "#late") === W.event.roll.kept); ok("in the outbox, not among the sent", (await kept(b, "outbox")).length === 1 && !(await mine(b)).length); await pic(b, "10-roll-kept"); await b.tap("#torath"); await until("the line about it", async () => (await text(b, "#notice")) === W.event.notice.outbox.replace("#", "୧"));
  // Chandu: nothing gets through at all
  await c.net(false); await c.tap("#rollbtn"); ok("no network at all: kept as well (END-3)", await on(c, "#roll", 14000) && (await kept(c, "outbox")).length === 1);
  await until("the first two on the server", async () => (await org.entries()).length === 2, 5000); ok("the server has Bina's wheel, though her phone does not know it", org.desk.entries.some(e => e.name === "ବିନା")); await Z(1500);
  await Promise.all([b.net(true), c.net(true)]); await until("both sent by themselves", async () => (await mine(b)).length === 1 && (await mine(c)).length === 1, 15000); const l = await org.entries();
  ok("every wheel arrived exactly once (END-3, LATE-6)", l.length === 3 && people.every(([n], i) => l.filter(e => e.name === n).length === 1 && l.find(e => e.name === n).answers === ANSWERS[i]), l.map(e => e.name).join()); ok("Bina's phone asked twice, with the same wheel", b.joins >= 2 && (await mine(b))[0].id === l.find(e => e.name === "ବିନା").id, `${b.joins} times`);
  ok("nothing waits any more", !(await kept(b, "outbox")).length && !(await kept(c, "outbox")).length && !await b.locator("#notice").isVisible());
  await a.tap("#torath"); ok("then to everybody's wheels", await on(a, "#konark, #place")); await pic(a, "11-place"); await c.tap("#torath"); ok("the next person can play on this phone (LOB-7)", await a.tap('[data-v="lobby"]').then(() => text(a, "#lobh")) === W.event.lobby.another && await a.locator("#lobmine .mycard").isVisible()); await pic(a, "12-lobby-another");
});

await part("open", async () => {
  const p = await Player.here(), V = ["ରାମପୁର", "ଗୋପାଳପୁର", "ନୂଆଗାଁ"]; for (let i = 0; i < 9; i++) await p.join("ଖେଳାଳି " + od(i + 1), V[i % 3], [...KEY].map((k, q) => (q * 7 + i * 5) % 24 < 9 + i ? k : not(k, 1 + (q + i) % 3)).join(""));
  await a.tap('[data-v="board"]'); await until("twelve wheels", async () => (await a.locator("#fresh span").allTextContents()).includes("ଖେଳାଳି ୯")); ok("while open: wheels of each village, and the latest names (BRD-1)", (await a.locator("#villages li").count()) === 3 && (await a.locator("#villages b").allTextContents()).join() === "୪,୪,୪" && (await a.locator("#fresh span").count()) === 6); ok("what gives points", (await text(a, ".how")).includes("+୧୦") && !await a.locator("#tosun").isVisible()); await Z(1100); await pic(a, "13-villages");
  await a.tap('[data-v="lobby"]'); await a.tap("#lobmine .mycard"); ok("the own wheel can be opened, without marks before the reveal (OWN-1, KEY-4)", await on(a, "#own") && await text(a, "#ownsay") === W.event.own.later && !await a.locator("#ownlist .good, .rimlamp").count()); await pic(a, "14-own-before");
  ok("nothing on the phone knows the right answers (KEY-2, KEY-3)", !(await a.evaluate(k => JSON.stringify(localStorage) + document.body.innerHTML, KEY)).includes(KEY));
});

let hits = 0;
const drawn = async n => {
  await org.spin(); const s = org.desk.spins.at(-1), t = Date.now(); ok(`spin ${n}: every phone goes there by itself (BRD-1)`, (await each(p => on(p, "#sunny", 3000))).every(Boolean)); ok("it says nothing while it turns", (await each(p => text(p, "#sunsay"))).every(x => x === "…")); if (n === 1) { await Z(2500); await pic(a, "16-sun-turning"); await fits("Sun wheel"); await pic(b, "16-sun-turning-320"); }
  const w = `ପ୍ରଶ୍ନ ${od(s.q + 1)}, ଉତ୍ତର ${"କଖଗଘ"["ABCD".indexOf(s.a)]}`; await each(p => until("the end of the spin", async () => (await text(p, "#sunsay")).includes(w), 9000)); const took = Date.now() - t; ok("it stops after about seven seconds on every phone together (SUN-1)", took > 6500 && took < 9500, `${took} ms`);
  for (const [i, p] of all.entries()) { const won = ANSWERS[i][s.q] === s.a; if (won) hits++; ok(`${people[i][0]} is told ${won ? "of the hit" : "that it was not this time"} (BRD-1)`, await p.locator(won ? "#sunsay .got" : "#sunsay .miss").isVisible()); }
  ok("the names of those it hit (SUN-5)", (await a.locator("#sunnames span").allTextContents()).sort().join() === [...s.names].sort().join() && (await text(a, "#sunsay")).includes(od(s.hits) + W.sun.hits)); return s;
};
await part("sun", async () => {
  const d = await guest("late", { kept: { me: { name: "ଡେରି", village: "ପୁରୀ" }, draft: [0, 1, 2, ...Array(21).fill(null)], at: 3 }, path: "/#/lobby" }); await d.tap("#startbtn"); ok("somebody is still playing", await on(d, "#qpanel")); const e = await guest("full", { kept: { me: { name: "ପୂରା", village: "ପୁରୀ" }, draft: [..."ABCD".repeat(6)].map(x => "ABCD".indexOf(x)), at: 0 }, path: "/#/lobby" }); await e.tap("#startbtn"); ok("somebody has a full wheel", await on(e, "#ready"));
  await org.do("close"); ok("at the close an unfinished wheel stops (LATE-4)", await on(d, "#lobby") && await text(d, "#lobh") === W.event.lobby.closed); ok("a full one can still be rolled (LATE-4)", await e.locator("#rollbtn").isVisible()); await e.tap("#home"); await e.tap("#startbtn"); await e.tap("#rollbtn"); ok("and is taken like any other", await on(e, "#roll") && !await e.locator("#late").isVisible() && (await org.entries()).some(x => x.name === "ପୂରା" && !x.guest));
  await pic(d, "15-closed"); await d.close(); await e.close(); await a.tap('[data-v="board"]'); ok("closed: the Sun wheel waits, turning slowly", await on(a, "#sunny") && await a.locator("#sunwheel .idle").count() === 1 && (await text(a, "#sunsay")).startsWith(W.event.board.wait)); await pic(a, "15-sun-waits");
  await drawn(1); await pic(a, "17-sun-stopped"); await b.tap('[data-v="lobby"]');
  await org.do("unspin", { n: 1 }); await until("the spin taken back", async () => (await text(a, "#sunsay")).startsWith(W.event.board.wait)); ok("a spin that is taken back is gone on the phones (SUN-4)", await a.locator("#sunwheel .idle").count() === 1); hits = 0;
  await drawn(1); await drawn(2); await a.tap('[data-v="lobby"]'); await Z(300); await a.tap('[data-v="konark"], [data-v="place"]'); const won = org.desk.spins.filter(s => ANSWERS[0][s.q] === s.a).length; ok("elsewhere the line under the header tells it", await text(a, "#notice") === (won ? W.sun.caught.replace("#", od(won * 10)) : W.sun.soon), await text(a, "#notice")); await pic(a, "18-place-closed");
});

await part("reveal", async () => {
  await org.do("reveal"); const t = Date.now(), top = await until("the winners", async () => { await org.do("desk"); return org.desk.top; }); ok("every phone goes to the race by itself (BRD-2)", (await each(p => on(p, "#race", 3000))).every(Boolean)); await Z(5000); ok("eight wheels race, nobody has won yet", await a.locator("#lanes .lane .rw svg").count() === 8 && await text(a, "#racetitle") === W.event.board.race); await pic(a, "19-race"); await fits("race"); await pic(b, "19-race-320");
  await each(p => until("the winners", async () => (await text(p, "#racetitle")).endsWith(W.event.board.won), 12000)); const took = Date.now() - t; ok("the race takes about eleven seconds (BRD-2)", took > 10000 && took < 14500, `${took} ms`); await Z(1000);
  const lanes = await a.locator("#lanes .lane").evaluateAll(l => l.map(e => [e.dataset.id, e.querySelector(".rk").textContent, e.querySelector(".sc").textContent])); ok("the winners stand in the server's order, equal points share a place (PTS-2)", JSON.stringify(lanes) === JSON.stringify(top.map(p => [p.id, od(p.rank), od(p.score)])), JSON.stringify(lanes));
  const w = org.desk.awards, s = await text(a, "#awards"); ok("twin wheels, from different villages (PTS-4)", !!w.twins && w.twins.who.every(x => s.includes(`${x.name} (${x.village})`)) && s.includes(od(w.twins.same) + W.event.board.twinsSame) && w.twins.who[0].village !== w.twins.who[1].village, s); ok("village cup (PTS-5)", !!w.cup && s.includes(w.cup.village) && s.includes(`${W.event.board.average[0]}${od(w.cup.avg)}`), s);
  ok("the way to the own wheel stands after the third", await a.locator("#lanes > :nth-child(4)#mine").count() === 1); await a.evaluate(() => scrollTo(0, 0)); await pic(a, "20-winners"); await a.locator("#awards").scrollIntoViewIfNeeded(); await pic(a, "21-awards"); await fits("winners"); await pic(b, "20-winners-320"); await pic(c, "20-winners-412");
});

await part("own", async () => {
  const l = await org.entries();
  for (const [i, p] of all.entries()) {
    const e = l.find(e => e.name === people[i][0]); await p.tap("#mine .mycard"); await on(p, "#own"); const s = await text(p, "#ownsay"); ok(`${e.name}: points and place as the server counts them (OWN-1, PTS-1)`, s.includes(`${W.event.own.total} ${od(e.score)}`) && s.includes(`${od(l.filter(x => !x.guest).length)}${W.event.own.placeOf}${od(e.rank)}`), s);
    const good = [...ANSWERS[i]].filter((x, q) => x === KEY[q]).length, wrong = await p.locator("#ownlist li").evaluateAll((l, [mine, key]) => l.flatMap((li, q) => { const all = [...li.querySelectorAll(".ans")], a = "କଖଗଘ", is = all[0].querySelector("i").textContent === a["ABCD".indexOf(mine[q])] && all[0].classList.contains("good") === (mine[q] === key[q]), last = all.at(-1); return is && last.classList.contains("good") && last.querySelector("i").textContent === a["ABCD".indexOf(key[q])] ? [] : [q + 1]; }), [ANSWERS[i], KEY]);
    ok("every question shows the own answer and the right one (OWN-1)", !wrong.length, "questions " + wrong.join()); ok("a lamp on every right spoke (OWN-1)", await p.locator("#ownwheel .rimlamp").count() === good); if (!i) { await pic(p, "22-own"); await p.locator("#ownlist li").nth(5).scrollIntoViewIfNeeded(); await pic(p, "23-own-list"); } else await pic(p, `22-own-${i === 1 ? 320 : 412}`);
    ok("the right answers are not written down (KEY-3)", !(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes(KEY));
  }
  await a.tap("#ownboard"); await Z(400); ok("back to the winners without a second race", (await text(a, "#racetitle")).endsWith(W.event.board.won)); await a.tap('[data-v="lobby"]'); ok("the lobby: the results are out, with the place", await text(a, "#lobh") === W.event.lobby.results && (await text(a, "#lobmine .mycard small")).startsWith(W.event.own.place), await text(a, "#lobmine .mycard")); await pic(a, "24-lobby-results");
  await a.reload(); await on(a, "#lobby", 8000); await a.tap("#lobmine .mycard"); await until("the answers after a reload", async () => (await text(a, "#ownsay")).startsWith(W.event.own.total)); ok("after a reload the server tells it again (KEY-3)", true);
});

await part("again", async () => {
  await a.tap("#ownboard"); await org.do("close"); ok("a tie: closed again, the phones go back to the Sun wheel (EVT-7)", (await each(p => until("the Sun wheel", async () => await p.locator("#sunny").isVisible() || !await p.locator("#board").isVisible(), 4000))).every(Boolean) && await a.locator("#sunny").isVisible()); ok("and forget the right answers", await a.evaluate(() => !document.querySelector("#ownlist .good"))); await drawn(3); await org.do("reveal"); ok("then the winners once more", (await each(p => on(p, "#race", 3000))).every(Boolean));
  await org.do("reset", { confirm: "DELETE ALL" }); ok("a new round: everybody is back in the lobby (EVT-6)", (await each(p => on(p, "#lobby", 4000))).every(Boolean)); ok("the old wheels are forgotten (5.9)", (await Promise.all(all.map(mine))).every(l => !l.length) && !await a.locator("#lobmine").isVisible()); await pic(a, "25-new-round");
});
await end();
