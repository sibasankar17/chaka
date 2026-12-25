// Version 1's own test of the organiser page (tmp/shoot/org.mjs), on the new build. Adapted are only addresses, paths and hooks,
// and it is divided into parts that sign in by themselves. What is expected is what version 1 did: no expectation is changed.
// A name that begins with "phone:" needs the player's page. ORG_AT, PHONE_AT, API_AT: other addresses. NEED="server hooks".
import { PORT, Z, at, end, ok, part, phone, pic, secrets } from "../browser/kit.mjs";
const { pin: PIN } = secrets(), OR = process.env.ORG_AT || at(PORT.hooks), PH = process.env.PHONE_AT || OR, API = process.env.API_AT || at(PORT.server);
const p = await phone(null, { name: "organiser", scale: 1.3 }), msg = () => p.locator("#msg").textContent();
let g = null; const player = async () => { if (!g) { g = await phone(null, { name: "player", scale: 1.3 }); await g.goto(PH + "/#/lobby"); await Z(2500); } return g; };
const two = async s => { await p.click(s); await p.click(s); await Z(700); };
const LIST = "ରାମପୁର\nନୂଆଗାଁ\nବଡ଼ଗାଁ\nଗୋପାଳପୁର\n\nରାମପୁର\nକୋଣାର୍କ\nପୁରୀ\nଭୁବନେଶ୍ୱର\nକାକଟପୁର";
const enter = async () => { await p.fill("#pin", PIN); await p.click("#login button"); await p.locator("#desk").waitFor(); };
/** For a part that runs alone: signed in, a new round, the eight villages. In a whole run the part before has left it so. */
const ready = async state => {
  if (!p.url().includes("organiser")) await p.goto(OR + "/organiser.html"); await p.locator("#login, #desk").first().waitFor(); if (await p.locator("#login").isVisible()) await enter();
  if (await p.evaluate(s => data.state === s && data.places.length === 8, state)) return;
  await p.click('[data-to="run"]'); await two("#reset"); await p.click('[data-to="places"]'); await p.fill("#places", LIST); await p.click("#placeform > button"); await Z(700); await p.click('[data-to="run"]');
  if (state === "waiting") return; await p.click('[data-do="open"]'); await Z(700); await wheels(); await p.waitForFunction(() => data.count === 3, null, { timeout: 6000 }); if (state === "closed") await two('[data-do="close"]');
};
const hx = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join(""), join = (name, village) => fetch(API + "/api/join", { method: "POST", headers: { origin: OR, "content-type": "application/json" }, body: JSON.stringify({ req: hx(), src: "phone", name, village, answers: "ABCD".repeat(6), helped: 0 }) }).then(r => r.json());
const wheels = async () => { await join("ଏକ", "ରାମପୁର"); await join("ଦୁଇ", "ରାମ ପୁର"); await join("ତିନି", "Rampur"); };

await part("sign-in", async () => {
  await p.goto(OR + "/organiser.html"); await p.fill("#pin", "00000000x"); await p.click("#login button"); await Z(700); ok("wrong PIN refused", (await msg()).includes("not right"));
  await p.fill("#pin", PIN); await p.click("#login button"); await Z(900); ok("signed in", await p.locator("#desk").isVisible(), await msg()); await p.reload(); await Z(1200); ok("still signed in after a refresh", await p.locator("#desk").isVisible());
  ok("the PIN itself is not kept", await p.evaluate(x => !JSON.stringify(localStorage).includes(x) && /^s:[0-9a-f]{64}$/.test(localStorage["chaka-organiser"]), PIN));
  await two("#reset"); ok("reset", (await p.locator("#now").textContent()).startsWith("Not open"), await msg()); await pic(p, "o1");
  await p.click('[data-to="places"]'); await p.fill("#places", LIST); await p.click("#placeform > button"); await Z(700); ok("villages saved, doubles out", await p.evaluate(() => data.places.length === 8), await msg()); await pic(p, "o6");
});
await part("phone-villages", async () => { await ready("waiting"); const g = await player();
  ok("phone: offers the villages in order", JSON.stringify(await g.locator("#lchips button").allTextContents()) === JSON.stringify(await p.evaluate(() => data.places))); await pic(g, "o2"); });
await part("phone-message", async () => { await ready("waiting"); const g = await player();
  await p.click('[data-to="run"]'); await p.fill("#note", "ଖାଇବା ପରେ ଖେଳ ଆରମ୍ଭ ହେବ!"); await p.click("#noteform button"); await Z(700); ok("phone: message on it", (await g.locator("#say").textContent()).includes("ଖାଇବା") && await g.locator("#say").isVisible()); await pic(g, "o3"); });
await part("wheels", async () => {
  await ready("waiting"); await p.click('[data-to="run"]'); await p.click('[data-do="open"]'); await Z(700); await wheels(); await Z(5600); ok("list refreshes by itself", (await p.locator("#rows li").count()) === 3);
  await p.click('[data-to="places"]'); await p.locator("#typed button").first().click(); await p.fill("#evill", "ରାମପୁର"); await p.click('#editform [value="ok"]'); await Z(900); ok("village renamed on its wheels", await p.evaluate(() => data.typed.length === 2), JSON.stringify(await p.evaluate(() => data.typed)));
  await p.click('[data-to="entries"]'); await p.locator("#rows [data-e]").first().click(); await p.fill("#ename", "ନୂଆ ନାମ"); await p.click('#editform [value="ok"]'); await Z(900); ok("name edited", await p.evaluate(() => data.entries.some(e => e.name === "ନୂଆ ନାମ")), await msg());
  await Z(6200); await pic(p, "o7"); await p.click('[data-to="run"]'); await two('[data-do="close"]'); ok("closed", await p.evaluate(() => data.state === "closed"), await msg());
});
await part("phone-sun", async () => { await ready("closed"); const g = await player();
  await Z(1000); await g.tap("#lobboard"); await Z(600); ok("phone: waits at the Sun wheel, turning", await g.locator("#sunny").isVisible() && await g.locator("#sunwheel .idle").count() === 1); await pic(g, "o4"); });
await part("spin", async () => {
  await ready("closed"); await p.click('[data-to="run"]'); await p.click("#spin"); await Z(9500); ok("spun", await p.evaluate(() => data.spins.length === 1)); await pic(p, "o5"); await two("#unspin"); await Z(500); ok("spin taken back", await p.evaluate(() => data.spins.length === 0));
});
await part("phone-unspin", async () => { await ready("closed"); const g = await player(); ok("phone: the spin is taken back there too", await g.evaluate(() => view.spins.length === 0)); });
await part("remove", async () => {
  await ready("closed"); await p.click('[data-to="entries"]'); for (let i = 0; i < 3; i++) { await two("#rows .danger"); await Z(400); } await Z(800); ok("last wheel removed: round starts again", await p.evaluate(() => data.state === "waiting"), await p.evaluate(() => data.state)); ok("villages stay", await p.evaluate(() => data.places.length === 8));
});
await part("phone-free", async () => { await ready("waiting"); const g = await player(); ok("phone: is free after the last wheel is gone", await g.locator("#lobby").isVisible()); });
await part("sign-out", async () => {
  await ready("waiting"); await p.click('[data-to="more"]'); await p.click("#out"); await Z(600); ok("signed out", await p.locator("#login").isVisible() && await p.evaluate(() => !localStorage["chaka-organiser"])); await enter(); await p.click('[data-to="places"]'); await p.fill("#places", ""); await p.click("#placeform > button"); await Z(500);
});
await end();
