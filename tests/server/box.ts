// A server of the tests' own: the real Worker and Durable Object under wrangler, on its own port with its own empty state.
// systemd runs it, as everything in the container, so the tests are started as root. Nothing here touches another server.
import { execFileSync } from "node:child_process";
import { chmodSync, chownSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { request } from "node:http";

export const PORT = 8791, ORIGIN = "http://localhost:5173";
const APP = process.cwd(), DEV = 1000, UNIT = `quiz-test-${PORT}`, KONARK = join(APP, "quizzes/konark"), VARS = "/srv/quiz/worker/.dev.vars", FIRST = "/srv/quiz/v1/server";
export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** The container's made-up key and authenticator secret; `pin` is that of the server of version 1. Never print them. */
export const secrets = () => { const s = readFileSync(VARS, "utf8"); return { pin: readFileSync(join(FIRST, ".dev.vars"), "utf8").match(/ADMIN_PIN="?([^"\n]+)/)![1], totp: s.match(/ADMIN_TOTP="?([A-Z2-7]+)/)![1], key: s.match(/ANSWER_KEY="?([A-D]+)/)![1] }; };

export class Box {
  private readonly dir = mkdtempSync("/tmp/quiz-server-"); readonly state = join(this.dir, "state/v3/do/chaka-Game");
  /** `main`: another entry than Konark's own, for counting. */
  constructor(main = join(KONARK, "server.ts")) {
    if (process.getuid?.() !== 0) throw new Error("start the server tests as root in the container: systemd runs their server");
    chownSync(this.dir, DEV, DEV); symlinkSync(join(KONARK, "wrangler.jsonc"), join(this.dir, "wrangler.jsonc")); symlinkSync(main, join(this.dir, "server.ts"));
    process.once("exit", () => this.end());
  }
  /** `vars`: other secrets than the container's made-up ones, or none at all. The state stays the same from start to start.
   *  `first`: the server of version 1.0 as it was released, on the same state. */
  // X_LOCAL_OBSERVABILITY: wrangler's own recorder writes a trace of every message, and with a thousand phones that costs far more than the server itself
  async start(vars?: Record<string, string>, first = false) {
    const dir = first ? join(this.dir, "v1") : this.dir;
    if (first && !existsSync(dir)) { mkdirSync(dir); chownSync(dir, DEV, DEV); for (const f of ["wrangler.jsonc", "src"]) symlinkSync(join(FIRST, f), join(dir, f)); }
    const file = join(dir, ".dev.vars"); rmSync(file, { force: true });
    if (vars) { writeFileSync(file, Object.entries({ ...vars, ORIGINS: ORIGIN }).map(([k, v]) => `${k}=${v}\n`).join("")); chmodSync(file, 0o600); chownSync(file, DEV, DEV); } else symlinkSync(first ? join(FIRST, ".dev.vars") : VARS, file);
    this.stop();                                             // one that a stopped run has left behind
    execFileSync("systemd-run", ["-q", "--collect", "-p", "MemoryMax=1500M", "-p", "RuntimeMaxSec=1500", `--unit=${UNIT}`, `--uid=${DEV}`, `--gid=${DEV}`, `--working-directory=${dir}`, "--setenv=HOME=/home/dev", "--setenv=CI=1", "--setenv=WRANGLER_SEND_METRICS=false", "--setenv=X_LOCAL_OBSERVABILITY=false", `--setenv=PATH=${process.env.PATH}`,
      join(APP, "node_modules/.bin/wrangler"), "dev", "--config", "wrangler.jsonc", "--local", "--ip", "0.0.0.0", "--port", String(PORT), "--inspector-port", "9291", "--persist-to", join(this.dir, "state"), "--show-interactive-dev-session=false"]);
    for (let i = 0; i < 120; i++) { try { if ((await http("GET", "/")).status === 200) return; } catch { /* not yet */ } await wait(500); }
    throw new Error("the test server did not start: " + this.log());
  }
  stop(hard = false) { try { if (hard) execFileSync("systemctl", ["kill", "-s", "KILL", UNIT], { stdio: "ignore" }); execFileSync("systemctl", ["stop", UNIT], { stdio: "ignore" }); } catch { /* not running */ } }
  /** On the same state. `hard`: as if the power had gone. */
  async restart(hard = false, vars?: Record<string, string>) { this.stop(hard); await this.start(vars); }
  /** Memory at most and processor time so far. */
  use() { const o = execFileSync("systemctl", ["show", UNIT, "-p", "MemoryPeak", "-p", "CPUUsageNSec", "--value"], { encoding: "utf8" }).trim().split("\n").map(Number); const [cpu, mem] = o[0] > o[1] ? o : [o[1], o[0]]; return `the test server: at most ${Math.round(mem / 2 ** 20)} MB, ${Math.round(cpu / 1e9)} s of processor`; }
  log() { return execFileSync("journalctl", ["-u", UNIT, "-n", "200", "--no-pager", "-o", "cat"], { encoding: "utf8" }); }
  end() { if (!existsSync(this.dir)) return; this.stop(); rmSync(this.dir, { recursive: true, force: true }); }
}

/** A plain request. `ip`: from which address it seems to come; Cloudflare sets that header itself, whatever a client says. */
export function http(method: string, path: string, body?: string, headers: Record<string, string> = {}, ip?: string): Promise<{ status: number; headers: Record<string, unknown>; text: string }> {
  return new Promise((done, fail) => {
    const r = request({ host: "127.0.0.1", port: PORT, method, path, agent: false, headers: { ...(ip && { "cf-connecting-ip": ip }), ...headers } }, res => {
      let text = ""; res.setEncoding("utf8"); res.on("data", d => text += d); res.on("end", () => done({ status: res.statusCode!, headers: res.headers, text }));
    });
    r.on("error", fail); r.end(body);
  });
}
