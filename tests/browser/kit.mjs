// What every browser test shares: phones, pictures, a trace of whatever failed. Started only through a run folder (RUN_DIR).
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const DIR = process.env.RUN_DIR; if (!DIR) { console.error("RUN_DIR is missing: a run keeps its pictures"); process.exit(2); }
export const PORT = { dev: 5173, rivers: 5174, app: 8080, v1: 8081, hooks: 8082, server: 8787, v1server: 8788 };
export const at = port => `http://localhost:${port}`;
export const Z = ms => new Promise(r => setTimeout(r, ms));
/** The test server's made-up key and authenticator secret. Never printed. */
export const secrets = () => { const s = readFileSync("/srv/quiz/worker/.dev.vars", "utf8"); return { totp: s.match(/ADMIN_TOTP="?([A-Z2-7]+)/)[1], key: s.match(/ANSWER_KEY="?([A-D]+)/)[1] }; };

/** How long a step may wait for something that should already be there. A story or a race that really takes longer names its own `timeout`. */
const WAIT = 4000;
let bad = 0; const open = [];
export const ok = (name, good, more = "") => { if (!good) bad++; console.log(good ? "ok  " : "FAIL", name, good ? "" : more); return !!good; };
export const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required",
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] });      // a test never reaches anything outside, above all not the live game

/** A phone. Errors in the page count as failures at the end. `trace: false` for a test of many minutes: a trace fills the memory. */
export async function phone(url, { w = 360, h = 640, name = "phone", scale = 2, sw = "block", trace = true, ...more } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, serviceWorkers: sw, ...more });
  if (trace) await c.tracing.start({ screenshots: true, snapshots: true });
  const p = await c.newPage(); p.setDefaultTimeout(WAIT); p.setDefaultNavigationTimeout(20000);
  p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text()));
  open.push({ c, p, name: `${name}-${w}` }); if (url) await p.goto(url); return p;
}
export const pic = (p, name) => p.screenshot({ path: join(DIR, name + ".png") });
/** One part of a test. If a step in it breaks off, the picture is kept and the next part still runs, so that one run shows every
 *  fault. `ONLY="reveal,offline"` runs just the parts whose names hold one of these words. Each part puts itself in its starting state. */
const only = (process.env.ONLY ?? "").split(",").filter(Boolean); let parts = 0, left = 0;
export async function part(name, run) {
  if (only.length && !only.some(o => name.includes(o))) { left++; return; }
  const t = Date.now(); parts++;
  try { await run(); } catch (e) {
    ok(`${name}: broke off`, false, (e?.stack || String(e)).split("\n").filter(l => /Error|exceeded|waiting for|tests\//.test(l)).slice(0, 4).join(" | "));
    for (const [i, { p }] of open.entries()) if (!p.isClosed()) await pic(p, `broke-${parts}-${i}`).catch(() => {});
  }
  console.log(`     ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
/** A test must end with this: it keeps the traces if anything failed. */
export async function end() {
  for (const { p, name } of open) if (p.errs.length && !p.errsExpected) ok(`no errors on ${name}`, false, [...new Set(p.errs)].slice(0, 5).join(" | "));
  for (const [i, { c, p, name }] of open.entries()) {
    if (bad && !p.isClosed()) await pic(p, `end-${i}-${name}`).catch(() => {});
    await c.tracing.stop(bad ? { path: join(DIR, `trace-${i}-${name}.zip`) } : undefined).catch(() => {});
  }
  if (left) console.log(`${left} parts left out by ONLY: this is not a full run`);
  console.log(bad ? `${bad} FAILED` : "ALL PASS"); await browser.close(); process.exit(bad ? 1 : 0);
}
process.on("unhandledRejection", async e => { ok("no step broke off", false, e?.stack || e); await end(); });
process.on("uncaughtException", async e => { ok("no step broke off", false, e?.stack || e); await end(); });
