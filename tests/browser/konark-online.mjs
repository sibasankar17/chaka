// Konark at an event, version 1 and version 2 beside each other: both phones are told the same by a server that is only pretended here.
// What the real server does is tested in event.mjs; here only the pictures, places and words are compared.
import { Z, end, ok, part } from "./kit.mjs";
import { N, PLAN, all, pair, same, shot, tap, texts } from "./konark-pair.mjs";
const API = "http://localhost:9", A = PLAN.map(a => "ABCD"[a]).join(""), KEY = PLAN.map((a, q) => "ABCD"[q % 3 ? a : a + 1 & 3]).join(""), right = [...A].filter((a, q) => a === KEY[q]).length;
const PLACES = ["ରାମପୁର", "ଗୋପାଳପୁର", "ନୂଆଗାଁ", "ବଡ଼ଗାଁ", "ପୁରୀ", "କାକଟପୁର", "ଭୁବନେଶ୍ୱର"], NAMES = ["ଆଶା", "ବିନା", "ଚନ୍ଦୁ", "ଦୀପା", "ଇନ୍ଦୁ", "ଗୋପାଳ", "ହରି", "ଜୟା", "କମଳା"];
const SPINS = [{ q: 3, a: A[3], hits: 14, names: NAMES }, { q: 8, a: A[8] === "A" ? "B" : "A", hits: 3, names: NAMES.slice(0, 3) }], me = { id: "k7", name: "ଆଶା", village: "ରାମପୁର" }, mine = [{ id: "k7", token: "t", place: 8, name: "ଆଶା", answers: A }];
const mark = (i, score, rank) => ({ id: i ? "k" + (20 + i) : "k7", name: NAMES[i], village: PLACES[i % 4], built: 24, right: i ? 15 - i : right, sun: i % 3 ? 0 : 10, own: 6, score, rank });
const TOP = [60, 57, 57, 52, 50, 47, 41, 40].map((s, i, l) => mark(i, s, 1 + l.filter(x => x > s).length));
const view = more => ({ now: Date.now(), round: "r1", start: null, state: "waiting", count: 0, places: PLACES, villages: [], recent: [], spins: [], lobby: { n: 0, names: [], villages: [] }, stats: null, top: null, awards: null, ...more });
const VILL = { villages: [["ରାମପୁର", 9], ["ଗୋପାଳପୁର", 5], ["ନୂଆଗାଁ", 5], ["ପୁରୀ", 2]].map(([v, n]) => ({ v, n })), recent: NAMES.slice(0, 6).map(name => ({ name })), count: 21 };
const result = { of: 21, key: KEY, mine: [{ ...mark(0, 60, 1), place: 8, answers: A }] };
/** Tells both phones the same news. */
async function told(both, v) { await both[0].evaluate(v => apply(v), v); both[1].news(v); await Z(350); }
const event = async (name, v, more = {}) => {
  const both = await pair(name, { api: API, ...more, first: async (p, which) => {
    p.errsExpected = true; await p.route(API + "/**", r => r.abort());
    if (which === "v1") return p.routeWebSocket(/\/api\/live/, () => {}); const lines = []; p.news = v => { p.now = v; for (const l of lines) l.send(JSON.stringify({ view: v })); };
    await p.routeWebSocket(/\/api$/, l => { lines.push(l); l.send(JSON.stringify({ view: p.now })); l.onMessage(m => { for (const c of JSON.parse(m)) if (["join", "mine"].includes(c.do)) l.send(JSON.stringify({ re: c.id, ok: c.do === "mine" ? result : { id: "k7", token: "t", place: 8, view: p.now } })); }); }); p.now = v;
  } });
  await all(both, p => p.waitForSelector("header")); await told(both, v); return both;
};
const inside = async both => { await tap(both, "#enter"); await all(both, p => p.waitForSelector("#gate", { state: "hidden", timeout: 9000 })); await Z(300); };

await part("lobby", async () => {
  const both = await event("lobby", view({ lobby: { n: 3, names: NAMES.slice(1, 4), villages: PLACES.slice(0, 2) } })); await inside(both); await shot(both, "50-lobby-form"); await same(both, "lobby form", ["#lobh", "#lobsay", "#lobform", "#lvill", "#lchips", "#lchips button:nth-child(3)", ".toright", "#lname", "#lobjoin"]); await texts(both, "lobby form", ["#lobh", "#lobsay", "#lobform label", "#lchips button", "#lobnote", "#lobjoin"]);
  await all(both, async p => { await p.fill("#lvill", "ରାମପୁର"); await p.fill("#lname", "ଆଶା"); await p.tap("#lobjoin"); }); await told(both, view({ lobby: { n: 9, names: NAMES, villages: PLACES.slice(0, 2) } })); await Z(500); await shot(both, "51-lamps");
  await same(both, "lamps", ["#lobh", "#lobsay", "#lobme", "#lobedit", "#lobcount", "#lamps", "#lamps button:nth-child(1)", "#lamps button:nth-child(5)", "#lamps svg"]); await texts(both, "lamps", ["#lobh", "#lobsay", "#lobname", "#lobvill", "#lobedit", "#lobcount", "#lamps button"]);
  const start = Date.now() + 754000; await told(both, view({ start, lobby: { n: 9, names: NAMES, villages: [] } })); await shot(both, "52-countdown"); await same(both, "countdown", ["#cd", "#cd small", "#cdt", "#lobh", "#lamps"]); await texts(both, "countdown", ["#cd small"]);
  await tap(both, 'nav [data-v="board"]').catch(() => {}); await tap(both, "#home"); await Z(500); await shot(both, "53-gate-countdown"); await texts(both, "gate", ["#gatetime", "#gatet"]);
});
await part("last seconds", async () => {
  const both = await event("ten", view(), { keep: { me } }); await inside(both); await told(both, view({ start: Date.now() + 9900, lobby: { n: 9, names: NAMES, villages: [] } })); await Z(700); await shot(both, "54-last-seconds"); await same(both, "last seconds", ["#cd", "#lobh", "#lamps"]);
});
await part("open", async () => {
  const both = await event("open", view({ state: "open", ...VILL }), { hash: "#/lobby", keep: { mine } }); await Z(400); await shot(both, "55-another-player"); await same(both, "another player", ["#lobmine", ".mycard", "#lobh", "#lobform", "#lobjoin", "nav"]); await texts(both, "another player", ["#lobh", ".mycard", "#lobjoin"]);
  await tap(both, 'nav [data-v="konark"]'); await all(both, p => p.waitForFunction(() => document.getElementById("ktemple").style.visibility === "hidden", null, { timeout: 12000 })); await Z(1200); await shot(both, "56-temple-own-garland"); await texts(both, "temple", ["#cntn", "#flank", "#marks text"]); await same(both, "garland", ["#marks use", "#marks text"]);
  await tap(both, 'nav [data-v="board"]'); await Z(900); await shot(both, "57-villages"); await same(both, "villages", ["#live h1", "#villages", "#villages li:nth-child(2) .rope b", "#live .how", "#fresh"]); await texts(both, "villages", ["#villages li", "#live .how", "#fresh span"]);
  await all(both, p => p.locator(".mycard").first().evaluate(e => e.click())); await Z(700); await shot(both, "58-own-before-the-results"); await texts(both, "own wheel before", ["#ownsay", "#own h1"]);
});
await part("closed", async () => {
  const both = await event("closed", view({ state: "closed", ...VILL }), { hash: "#/lobby", keep: { mine } }); await Z(500); await shot(both, "59-closed"); await texts(both, "closed", ["#lobh", "#lobsay", "#lobboard", "#notice"]); await tap(both, "#lobboard"); await Z(500); await texts(both, "before the Sun wheel", ["#sunsay"]);
  await told(both, view({ state: "closed", ...VILL, spins: SPINS.slice(0, 1) })); await all(both, p => p.waitForSelector("#sunsay .got", { timeout: 9000 })); await Z(3500); await shot(both, "60-sun-caught"); await texts(both, "caught", ["#sunsay", "#sunnames span"]); await same(both, "caught", ["#sunny h1", "#sunwheel", "#sunsay", "#sunsay .got", "#sunnames"]);
  await told(both, view({ state: "closed", ...VILL, spins: SPINS })); await all(both, p => p.waitForSelector("#sunsay .miss", { timeout: 9000 })); await Z(800); await shot(both, "61-sun-missed"); await texts(both, "missed", ["#sunsay", "#sunnames span"]);
  await tap(both, 'nav [data-v="lobby"]'); await Z(500); await texts(both, "back in the courtyard", ["#lobh", "#lobsay", "#notice"]); await shot(both, "62-closed-lobby");
});
await part("results", async () => {
  const both = await event("results", view({ state: "closed", ...VILL, spins: SPINS }), { hash: "#/board", keep: { mine } }); await both[0].evaluate(r => { const old = call; call = async (path, body) => path === "mine" ? { ok: r } : old(path, body); }, result);
  await told(both, view({ state: "revealed", ...VILL, spins: SPINS, top: TOP, awards: { twins: { same: 21, who: [{ name: "ଆଶା", village: "ରାମପୁର" }, { name: "ବିନା", village: "ଗୋପାଳପୁର" }] }, cup: { village: "ରାମପୁର", n: 9, avg: 48 } } })); await Z(3500); await same(both, "race", ["#racetitle", "#lanes", ".lane"]); await Z(2500); await shot(both, "63-race");
  await all(both, p => p.waitForSelector("#mine .mycard", { timeout: 15000 })); await Z(5200); await shot(both, "64-winners"); await texts(both, "winners", ["#racetitle", "#lanes", "#awards"]); await same(both, "winners", ["#racetitle", ".lane:nth-child(1)", ".lane:nth-child(2)", "#mine", ".lane:nth-child(6)", "#awards", "#awards div:nth-child(2)"]);
  await all(both, p => p.evaluate(() => scrollTo(0, 9999))); await Z(300); await shot(both, "65-awards"); await all(both, p => p.locator("#mine .mycard").evaluate(e => e.click())); await all(both, p => p.waitForSelector("#own:not([hidden]) details")); await all(both, p => p.evaluate(() => scrollTo(0, 0))); await Z(700); await shot(both, "66-own-with-right-answers");
  await same(both, "own wheel", ["#ownname", "#ownwheel", "#owntip", "#ownsay", "#ownlist", "#ownlist li:nth-child(1)", "#ownlist li:nth-child(2)"]); await texts(both, "own wheel", ["#ownsay", "#ownlist", "#ownboard"]); ok("a lamp on every right spoke", (await all(both, p => p.locator("#ownwheel .fl, #ownwheel [class*=lamp]").count())).every((n, _, l) => n === l[0]));
  for (const i of [2, 4]) { await all(both, p => p.evaluate(i => document.querySelectorAll("#ownlist li")[i].scrollIntoView(), i)); await Z(300); await shot(both, `67-own-list-${i}`); } await all(both, p => p.locator("#ownlist summary").nth(5).evaluate(e => e.click())); await all(both, p => p.evaluate(() => document.querySelectorAll("#ownlist li")[5].scrollIntoView())); await Z(300); await shot(both, "68-own-story-open");
  await tap(both, 'nav [data-v="lobby"]'); await Z(400); await shot(both, "69-results-lobby"); await texts(both, "courtyard after the results", ["#lobh", "#lobsay", ".mycard", "#lobboard", "#notice"]);
}); void N;
await end();
