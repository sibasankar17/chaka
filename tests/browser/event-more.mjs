// The rare cases of an event, each by itself, with the made-up key: a name that is taken, a wheel that waited too long, a phone that
// was closed while it was sending, an old round, the organiser's message. NEED="server hooks" LIMIT=400.
import { Z, end, ok, part, pic } from "./kit.mjs";
import { KEY, N, Organiser, Player, W, guest, kept, mine, on, text, uid, until } from "./event-kit.mjs";

const org = await Organiser.here(), full = (x = "ABCD") => x.repeat(N).slice(0, N), nums = s => [...s].map(x => "ABCD".indexOf(x));
const open = async () => { await org.fresh(); await org.do("open"); };
/** A phone whose wheel is full and stands before the roll. */
const ready = async (name, who, answers, more = {}) => { const p = await guest(name, { kept: { ...(who && { me: { name: who, village: "ରାମପୁର" } }), draft: nums(answers), at: 0, ...more }, path: "/#/lobby" }); if (who) { await p.tap("#startbtn"); await on(p, "#rollbtn"); } return p; };
const count = async n => (await org.entries()).filter(e => e.name === n);

await part("name-taken", async () => {
  await open(); await (await Player.here()).join("ଆଶା", "ରାମପୁର", full()); const p = await ready("taken", "ଆଶା", full("BCDA")); await p.tap("#rollbtn");
  ok("a name that is taken: the form comes and says why (END-1)", await on(p, "#who") && await text(p, "#werr") === W.event.why.name_used); ok("the form is as wide as the phone, no more", await p.evaluate(() => { const f = document.getElementById("whoform").getBoundingClientRect(); return f.left >= 15 && f.right <= innerWidth - 15; })); await pic(p, "30-name-taken"); await p.tap("#wcancel"); ok("back: the full wheel is still there", await p.locator("#rollbtn").isVisible() && !(await kept(p, "outbox"))?.length);
  await p.tap("#rollbtn"); await on(p, "#who"); await p.fill("#wname", "ଆଶା ଦାସ"); await p.tap("#wgo"); ok("with another name it goes", await on(p, "#roll") && (await count("ଆଶା ଦାସ")).length === 1 && (await count("ଆଶା")).length === 1); ok("with the same answers", org.desk.entries.find(e => e.name === "ଆଶା ଦାସ").answers === full("BCDA")); await p.close();
});

await part("name-later", async () => {
  await open(); await (await Player.here()).join("ବିନା", "ରାମପୁର", full()); const p = await ready("later", "ବିନା", full("CDAB")); await p.net(false); await p.tap("#rollbtn"); await on(p, "#roll", 14000); await p.tap("#torath"); const [e] = await kept(p, "outbox"); await p.net(true);
  ok("a waiting wheel whose name is taken: the form opens with it (LATE-5)", await on(p, "#who", 20000) && await p.inputValue("#wname") === "ବିନା" && await p.inputValue("#wvill") === "ରାମପୁର" && await text(p, "#werr") === W.event.why.name_used); ok("the form is as wide as the phone, no more", await p.evaluate(() => { const f = document.getElementById("whoform").getBoundingClientRect(); return f.left >= 15 && f.right <= innerWidth - 15; })); await pic(p, "31-name-later");
  await p.tap("#wcancel"); ok("back: it is not lost, the line under the header says so (LATE-5)", (await text(p, "#notice")).startsWith("ବିନା: " + W.event.why.name_used)); await pic(p, "32-refused-line"); await p.tap("#seen"); ok("from there the form comes back", await on(p, "#who"));
  await p.fill("#wname", "ବିନା ସାହୁ"); await p.tap("#wgo"); await until("the wheel", async () => (await mine(p)).length === 1); const l = await count("ବିନା ସାହୁ"); ok("corrected, it arrives once, with its own answers", l.length === 1 && l[0].answers === e.answers && org.desk.entries.length === 2); ok("nothing is left behind", !(await kept(p, "outbox")).length && !(await kept(p, "refused")).length); await p.close();
});

await part("closed-while-sending", async () => {
  await open(); const p = await ready("closed", "ଚନ୍ଦୁ", full("DABC")); p.cut.reply = true; await p.tap("#rollbtn"); await until("the wheel on the server", async () => (await count("ଚନ୍ଦୁ")).length === 1); await until("the cut", () => p.cut.all); await p.net(true); await p.reload(); await until("its reply", async () => (await mine(p)).length === 1, 15000);
  ok("the page was closed while it was sending: the wheel is there once (LATE-6)", (await count("ଚନ୍ଦୁ")).length === 1 && !(await kept(p, "outbox")).length); ok("and is not a game to go on with", !(await kept(p, "draft"))?.some(x => x !== null)); await p.close();
});

await part("too-late", async () => {
  await open(); const other = await Player.here(); for (let i = 0; i < 3; i++) await other.join("ଅନ୍ୟ " + i, "ପୁରୀ", full("ABDC")); const p = await ready("late", "ଡେରି", KEY); await p.net(false); await p.tap("#rollbtn"); await on(p, "#roll", 14000); await p.tap("#torath");
  await org.do("close"); await org.spin(); await p.net(true); await until("the late wheel", async () => (await mine(p)).length === 1, 20000); await until("the word about it", () => p.evaluate(t => said.includes(t), W.event.roll.guest), 9000); ok("after the first spin a waiting wheel is taken as a guest, and the header says so (4.5)", (await count("ଡେରି"))[0].guest === true && (await mine(p))[0].guest === true); await pic(p, "33-guest");
  await org.do("reveal"); await until("the winners", async () => (await text(p, "#racetitle")).endsWith(W.event.board.won), 16000); ok("it is not among the winners, even with every answer right", (await p.locator("#lanes .lane .nm").allTextContents()).every(s => !s.includes("ଡେରି")) && await p.locator("#lanes .lane").count() === 3); await p.tap("#mine .mycard"); await until("its answers", async () => (await p.locator("#ownwheel .rimlamp").count()) === N); ok("but it sees its own right answers, without a place", !(await text(p, "#ownsay")).includes(W.event.own.placeOf), await text(p, "#ownsay")); await pic(p, "34-guest-own");
  const l = await p.evaluate(() => JSON.stringify(localStorage)); ok("its own answers are kept, never a key", !/"key"/.test(l)); await p.close();
});

await part("old-round", async () => {
  await open(); const p = await ready("old", "ଅଭ୍ୟାସ", full()); await p.net(false); await p.tap("#rollbtn"); await on(p, "#roll", 14000); await p.tap("#torath"); const q = await guest("half", { kept: { me: { name: "ଅଧା", village: "ପୁରୀ" }, draft: [0, 1, 2, ...Array(21).fill(null)], at: 3 }, path: "/#/lobby" }); await q.tap("#startbtn"); await on(q, "#qpanel");
  await org.do("reset", { confirm: "DELETE ALL" }); ok("a new round while somebody plays: back to the lobby, the wheel in progress is cleared (5.9)", await on(q, "#lobby") && !(await kept(q, "draft"))?.some(x => x !== null)); await org.do("open"); await p.net(true);
  await until("the refusal", async () => (await text(p, "#notice")).includes(W.event.why.old_round), 20000); ok("a practice wheel never slips into the real event; the phone says why (4.5)", !(await org.entries()).length && !(await kept(p, "outbox")).length); await pic(p, "35-old-round"); await p.tap("#seen"); ok("once read, the line goes, and no form comes", !await p.locator("#notice").isVisible() && !await p.locator("#who").isVisible() && !(await kept(p, "refused")).length); await p.close(); await q.close();
});

await part("asleep", async () => {
  await open(); const round = org.desk.round, p = await guest("asleep", { kept: { me: { name: "ଶୋଇ", village: "ପୁରୀ" }, draft: [1, 1, ...Array(22).fill(null)], at: 2, mine: [{ id: "P0001", token: "x".repeat(32), place: 1, name: "ପୁରୁଣା", answers: full() }], seen: { state: "open", start: null, skew: 0, at: Date.now(), round: "of-yesterday" } }, path: "/#/lobby" });
  await until("the new round", async () => (await kept(p, "seen")).round === round); ok("a phone that slept through the reset forgets the old round too (5.9)", !(await mine(p)).length && !(await kept(p, "draft"))?.some(x => x !== null) && await kept(p, "me").then(m => m.name === "ଶୋଇ")); await p.close();
});

await part("message", async () => {
  await open(); const p = await guest("message", { path: "/#/lobby" }); await Z(500); const words = "ଖାଇବା ପରେ ଖେଳ ହେବ"; await org.do("note", { text: words }); await until("the message", async () => (await text(p, "#say")).includes(words) && await p.locator("#say").isVisible()); ok("the organiser's message stands in the header", true); await p.close();
});

await part("no-name", async () => {
  await open(); const p = await guest("noname", { kept: { draft: nums(full("CBAD")), at: 0 }, path: "/#/lobby" }); await p.fill("#lvill", "ପୁରୀ"); await p.fill("#lname", "ନୂଆ"); await p.tap("#lobjoin"); await on(p, "#rollbtn"); await p.tap("#rollbtn"); ok("a full wheel from before gets its name in the lobby and goes with one tap", await on(p, "#roll") && (await count("ନୂଆ")).length === 1); await p.close();
});
await end();
