// A first look at both quizzes: does the page open, does a question come, a story, an answer? Pictures of each.
import { PORT, Z, at, end, ok, part, phone, pic } from "./kit.mjs";
for (const [name, port] of [["rivers", PORT.rivers], ["konark", PORT.dev]]) await part(name, async () => {
  const p = await phone(at(port) + "/", { name }), konark = name === "konark"; await p.waitForSelector("#enter"); await Z(600); await pic(p, `${name}-1-gate`);
  await p.tap("#enter"); await Z(400); await pic(p, `${name}-2-opening`);
  if (konark) { await p.waitForSelector("#gate", { state: "hidden", timeout: 8000 }); await pic(p, `${name}-3-lobby`); await p.fill("#lvill", "Test"); await p.tap("#lobjoin"); }
  await p.waitForSelector("#opts:not(.wait)", { timeout: 8000 }); ok(`${name}: a question is on show`, await p.locator("#qpanel").isVisible()); await pic(p, `${name}-4-question`);
  await p.tap("#leaf"); await Z(700); await pic(p, `${name}-5-story`);
  await p.tap("#opts .opt >> nth=0"); await Z(700); await pic(p, `${name}-6-answered`);
});
await end();
