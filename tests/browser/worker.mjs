// The offline worker by itself (OFF-1, OFF-2, OFF-4): both quizzes are built, served from a small web host inside this test
// that can be slow, lose files or go away, and a new version is put on it.
import { build } from "vite";
import { createServer } from "node:http";
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { Z, end, ok, phone, pic } from "./kit.mjs";

const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".mp3": "audio/mpeg" }, tmp = mkdtempSync(join(tmpdir(), "worker-"));
/** A web host for one folder: `lag` in ms for everything, `lost`: a file it cannot find, `asked`: what was fetched. */
async function host(dir) {
  const h = { dir, lag: 0, lost: null, asked: [] };
  const s = createServer(async (q, r) => {
    const path = decodeURIComponent(q.url.split("?")[0]).replace(/^\/quiz\//, ""), f = join(h.dir, path || "index.html"); h.asked.push(q.url); if (h.lag) await Z(h.lag);
    if (h.lost?.test(path) || !existsSync(f) || path.includes("..")) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPE[extname(f)] ?? "text/plain", "cache-control": "max-age=600" }); r.end(readFileSync(f));
  });
  await new Promise(r => s.listen(0, "127.0.0.1", r)); h.url = `http://localhost:${s.address().port}/quiz/`; return h;
}
/** The next version, as the build would make it: another page, another script name, another version. */
function next(dir, name, mark) {
  const to = join(tmp, name); cpSync(dir, to, { recursive: true }); const js = readdirSync(join(to, "assets")).find(f => /^index-.*\.js$/.test(f)), now = js.replace("index-", `index-${mark}`);
  renameSync(join(to, "assets", js), join(to, "assets", now)); appendFileSync(join(to, "assets", now), `\ndocument.documentElement.dataset.now="${mark}";`);
  const put = (f, ...pairs) => { let s = readFileSync(join(to, f), "utf8"); for (const [a, b] of pairs) s = s.replaceAll(a, b); writeFileSync(join(to, f), s); };
  put("index.html", [js, now]); put("sw.js", [js, now], [/VERSION = "\w+"/g, `VERSION = "${mark}"`]); return to;
}
const version = p => p.evaluate(() => document.documentElement.dataset.now ?? "first"), boxes = p => p.evaluate(async () => (await caches.keys()).filter(k => /-game-/.test(k)));
/** Until nothing but this version is kept. The list is asked for in short steps, because one worker takes over from another meanwhile. */
async function alone(p, v) { for (let i = 0; i < 400; i++) { const b = await boxes(p); if (b.length === 1 && b[0].endsWith(v)) return; await Z(100); } throw Error(`kept: ${await boxes(p)}, not only ${v}`); }
/** The worker is in charge of the page; if not after 15 seconds, it says why. */
const ready = p => p.evaluate(async () => {
  for (let i = 0; i < 300; i++) { if (navigator.serviceWorker.controller) return; await new Promise(f => setTimeout(f, 50)); }
  const all = await navigator.serviceWorker.getRegistrations(), why = await navigator.serviceWorker.register("sw.js").then(r => r.installing?.state ?? "registered", e => String(e));
  throw Error(`the worker is not in charge: ${all.length} registrations, ${why}`);
});

for (const quiz of ["rivers", "konark"]) {
  process.env.QUIZ = quiz; const first = join(tmp, quiz); await build({ logLevel: "error", build: { outDir: first, emptyOutDir: true } });
  if (existsSync(join(first, "config.js"))) writeFileSync(join(first, "config.js"), "const API=\"\";\n");      // demo mode: a test never talks to the live game
  const list = JSON.parse(readFileSync(join(first, "sw.js"), "utf8").match(/FILES = (\[[^\]]*\])/)[1]);
  ok(`${quiz}: every file on the worker's list is there`, list.every(f => existsSync(join(first, f.split("?")[0] || "index.html"))), list.join());
  const h = await host(first), p = await phone(h.url, { sw: "allow", name: quiz }), c = p.context(); p.errsExpected = true;
  if (process.env.TELL) { c.on("serviceworker", w => console.log("worker", w.url())); c.on("console", m => console.log("page:", m.text())); p.on("pageerror", e => console.log("error:", e.message)); console.log(h.asked.join(" ")); }
  await ready(p).catch(e => { console.log(p.errs.join("\n"), h.asked.join(" ")); throw e; }); await Z(600); ok(`${quiz}: OFF-1 kept after the first visit`, (await boxes(p)).length === 1, (await boxes(p)).join());

  await c.setOffline(true); await p.reload(); await Z(500);
  ok(`${quiz}: OFF-1 opens without a signal`, await version(p) === "first" && await p.evaluate(() => document.styleSheets.length > 0 && !!document.body)); await pic(p, `${quiz}-offline`);
  const got = await p.evaluate(l => Promise.all(l.map(f => fetch(f).then(r => r.ok, () => false))), list); ok(`${quiz}: OFF-1 page, scripts, styles and fonts all answer without a signal`, got.every(Boolean), list.filter((_, i) => !got[i]).join());
  await c.setOffline(false);

  h.dir = next(first, quiz + "2", "second"); await p.reload(); ok(`${quiz}: OFF-1 a new version is shown at the first visit`, await version(p) === "second", await version(p));
  await c.setOffline(true); await p.reload(); ok(`${quiz}: OFF-2 and at once kept: it does not fall back to the old one`, await version(p) === "second", await version(p)); await c.setOffline(false); await p.reload();
  await alone(p, "second"); ok(`${quiz}: only the new version stays on the phone`, true);

  h.dir = next(first, quiz + "3", "third"); h.lost = /assets\/index-third/; await p.reload(); await Z(800);
  ok(`${quiz}: OFF-2 a version with a missing part does not replace the old one`, await version(p) === "second", await version(p));
  await c.setOffline(true); await p.reload(); ok(`${quiz}: OFF-2 and the old one still opens without a signal`, await version(p) === "second", await version(p)); await c.setOffline(false);

  h.lost = null; h.lag = 5000; const t = Date.now(); await p.reload({ waitUntil: "commit" }); const ms = Date.now() - t; await p.waitForLoadState();
  ok(`${quiz}: OFF-1 after 3 seconds without an answer the kept page comes`, ms > 2700 && ms < 4600 && await version(p) === "second", `${ms} ms, ${await version(p)}`);
  h.lag = 0; await alone(p, "third");
  await p.reload(); ok(`${quiz}: OFF-2 the new version comes when all its parts have arrived`, await version(p) === "third", await version(p));

  // a network that answers everything with its own page (a hotel, a railway station)
  const portal = join(tmp, quiz + "-portal"); cpSync(first, portal, { recursive: true }); writeFileSync(join(portal, "index.html"), "<h1>Please log in</h1>"); writeFileSync(join(portal, "sw.js"), "<h1>Please log in</h1>");
  h.dir = portal; await p.reload(); ok(`${quiz}: a foreign page does not replace the game`, await version(p) === "third", await version(p));

  if (quiz === "konark") {
    const piece = await p.evaluate(async () => {
      const c = await caches.open("test-clips"), body = new Uint8Array(1000).map((_, i) => i % 251); await c.put("voice/f/zz.mp3?v=1", new Response(body, { headers: { "content-type": "audio/mpeg" } }));
      const r = await fetch("voice/f/zz.mp3?v=1", { headers: { range: "bytes=100-199" } }), b = new Uint8Array(await r.arrayBuffer()); await caches.delete("test-clips"); return [r.status, b.length, b[0], r.headers.get("content-range")].join();
    });
    ok("konark: a kept clip is given in the piece the phone asks for", piece === "206,100,100,bytes 100-199/1000", piece);
  }
}

// OFF-4: one changed clip changes one address
const clips = dir => { const js = readdirSync(join(dir, "assets")).filter(f => f.endsWith(".js")).map(f => readFileSync(join(dir, "assets", f), "utf8")).join(""); return new Map([...js.matchAll(/["'`]?((?:[fm]\/)?[\w]+)["'`]?:[`"']([0-9a-f]{6})[`"']/g)].map(m => [m[1], m[2]])); };
const quizzes = join(process.cwd(), "quizzes"), one = clips(join(tmp, "konark"));
ok("OFF-4 every clip, effect and picture of Konark has a version of its own", one.size === 246 + 3 + 31, `${one.size}`);
const { createHash } = await import("node:crypto"); const real = createHash("sha1").update(readFileSync(join(quizzes, "konark/public/voice/f/01.mp3"))).digest("hex").slice(0, 6);
ok("OFF-4 and it is made from its contents", one.get("f/01") === real, `${one.get("f/01")} ${real}`);
await end();
