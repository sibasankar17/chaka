// What every browser test shares: phones, pictures, a trace of whatever failed. Started only through a run folder (RUN_DIR).
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const DIR = process.env.RUN_DIR; if (!DIR) { console.error("RUN_DIR is missing: a run keeps its pictures"); process.exit(2); }
export const PORT = { dev: 5173, rivers: 5174, app: 8080, v1: 8081, hooks: 8082, server: 8787, v1server: 8788 };
export const at = port => `http://localhost:${port}`;
export const Z = ms => new Promise(r => setTimeout(r, ms));
/** The test server's made-up key and PIN. Never printed. */
export const secrets = () => { const s = readFileSync("/srv/quiz/worker/.dev.vars", "utf8"); return { pin: s.match(/ADMIN_PIN="?([^"\n]+)/)[1], key: s.match(/ANSWER_KEY="?([A-D]+)/)[1] }; };

let bad = 0; const open = [];
export const ok = (name, good, more = "") => { if (!good) bad++; console.log(good ? "ok  " : "FAIL", name, good ? "" : more); return !!good; };
export const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

/** A phone. Errors in the page count as failures at the end. */
export async function phone(url, { w = 360, h = 640, name = "phone", scale = 2, sw = "block", ...more } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, serviceWorkers: sw, ...more });
  await c.tracing.start({ screenshots: true, snapshots: true }); const p = await c.newPage(); p.setDefaultTimeout(20000);
  p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text()));
  open.push({ c, p, name: `${name}-${w}` }); if (url) await p.goto(url); return p;
}
export const pic = (p, name) => p.screenshot({ path: join(DIR, name + ".png") });
/** A test must end with this: it keeps the traces if anything failed. */
export async function end() {
  for (const { p, name } of open) if (p.errs.length && !p.errsExpected) ok(`no errors on ${name}`, false, [...new Set(p.errs)].slice(0, 5).join(" | "));
  for (const [i, { c, p, name }] of open.entries()) {
    if (bad && !p.isClosed()) await pic(p, `end-${i}-${name}`).catch(() => {});
    await c.tracing.stop(bad ? { path: join(DIR, `trace-${i}-${name}.zip`) } : undefined).catch(() => {});
  }
  console.log(bad ? `${bad} FAILED` : "ALL PASS"); await browser.close(); process.exit(bad ? 1 : 0);
}
process.on("unhandledRejection", async e => { ok("no step broke off", false, e?.stack || e); await end(); });
process.on("uncaughtException", async e => { ok("no step broke off", false, e?.stack || e); await end(); });
