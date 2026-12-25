// The question screen of version 1 and of version 2 in the same state, as pictures to be looked at side by side.
import { PORT, Z, at, end, ok, part, phone, pic } from "./kit.mjs";
const places = {}, N = 24, some = n => Array.from({ length: N }, (_, q) => q < n ? [0, 1, 2, 3, 0, 1][q % 6] : null);
for (const [name, port] of [["v1", PORT.v1], ["v2", PORT.dev]]) for (const [w, h] of [[360, 640], [320, 568]]) await part(`${name} at ${w}`, async () => {
  const p = await phone(null, { w, h, name }); await p.route("**/config.js*", r => r.fulfill({ contentType: "text/javascript", body: "const API=\"\";" }));      // both in demo mode
  await p.addInitScript(d => { if (!sessionStorage.begun) { sessionStorage.begun = 1; localStorage.setItem("chaka-draft", JSON.stringify(d)); localStorage.setItem("chaka-at", "6"); localStorage.setItem("chaka-geared", "1"); } }, some(6));
  await p.goto(at(port) + "/#/build"); await p.waitForSelector("#opts:not(.wait)"); await p.waitForFunction(() => document.getElementById("hubn").textContent.length > 3); await Z(2500); await pic(p, `${w}-question-${name}`);
  const parts = await p.evaluate(() => ["header", "#wheelbox", "#wheelbox > svg", "#qpanel > .q", "#leaf", "#opts .opt:nth-child(1)", "#opts .opt:nth-child(4)", "#prev", "#aid", "#next"].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return `${s} ${[b.left, b.top, b.width, b.height].map(v => Math.round(v)).join(" ")}`; }));
  const first = places[w]; places[w] = parts; if (first) ok(`${w} px: every part has the place of version 1`, parts.every((x, i) => x === first[i]), parts.filter((x, i) => x !== first[i]).join(" | ") + " instead of " + first.filter((x, i) => x !== parts[i]).join(" | "));
  await p.tap("#prev"); await Z(600); await p.waitForSelector("#opts:not(.wait)"); await Z(1300); await p.tap("#leaf"); await Z(900); await pic(p, `${w}-story-${name}`);
  await p.evaluate(d => { localStorage.setItem("chaka-draft", JSON.stringify(d)); }, some(24)); await p.reload(); await Z(600); await p.goto(at(port) + "/#/lobby"); await p.reload(); await Z(900);
  await p.fill("#lvill", "Test"); await p.tap("#lobjoin"); await p.waitForSelector("#ready:not([hidden])"); await Z(1800); await pic(p, `${w}-ready-${name}`);
  await p.tap("#gear"); await Z(400); await pic(p, `${w}-settings-${name}`);
});
await end();
