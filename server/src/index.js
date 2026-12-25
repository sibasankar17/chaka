// Chaka quiz server: saves wheels, marks them, and keeps every screen up to date.
// One Durable Object holds the whole event, so two entries can never race each other.
import { DurableObject } from "cloudflare:workers";
import { VILLAGES } from "./villages.js";

const QUESTIONS = 24, MAX_ENTRIES = 3000, MAX_SCREENS = 600, TOP = 8, SUN = 10, MAX_SPINS = 12, PASS_DAYS = 14;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
});
class Refuse extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("origin") || "";
    const allowed = (env.ORIGINS || "").split(",").map(s => s.trim()).includes(origin);
    if (!url.pathname.startsWith("/api/")) return new Response("Chaka quiz server is running.\n");
    if (!allowed) return json({ error: "origin" }, 403);
    const cors = { "access-control-allow-origin": origin, "vary": "origin" };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors,
      "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, authorization", "access-control-max-age": "86400" } });
    const res = await env.GAME.get(env.GAME.idFromName("quiz")).fetch(req);
    if (res.status === 101) return res;
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};

// Names keep Odia joiners; control characters and extra spaces go.
const clean = v => typeof v === "string" ? v.normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "";
const same = s => s.toLowerCase().replace(/[\u200b-\u200d.\s]/g, "");
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");

export class Game extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, village TEXT NOT NULL, who TEXT NOT NULL UNIQUE, src TEXT NOT NULL,
      answers TEXT NOT NULL, token TEXT NOT NULL, req TEXT NOT NULL UNIQUE, at INTEGER NOT NULL)`);
    if (!this.sql.exec("SELECT 1 FROM pragma_table_info('entries') WHERE name='helped'").toArray().length) this.sql.exec("ALTER TABLE entries ADD COLUMN helped INTEGER NOT NULL DEFAULT 0");
    this.sql.exec("CREATE TABLE IF NOT EXISTS live (run TEXT PRIMARY KEY, first TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    this.hits = new Map();
  }
  get(k, d) { const r = this.sql.exec("SELECT v FROM meta WHERE k=?", k).toArray(); return r.length ? r[0].v : d; }
  set(k, v) { this.sql.exec("INSERT INTO meta VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v)); }
  unset(k) { this.sql.exec("DELETE FROM meta WHERE k=?", k); }

  // The countdown opens the quiz by itself, whether or not the organiser's phone is on.
  due() {
    const at = +this.get("start", 0);
    if (!at || Date.now() < at) return false;
    this.unset("start"); this.set("state", "open"); return true;
  }
  // Closed or revealed with no wheel left means the round is over: go back to the start, or every phone waits for a spin that cannot come.
  empty() {
    if (!["closed", "revealed"].includes(this.get("state", "waiting")) || this.sql.exec("SELECT 1 FROM entries LIMIT 1").toArray().length) return false;
    this.sql.exec("DELETE FROM live"); this.sql.exec("DELETE FROM meta WHERE k NOT IN ('places', 'passes')"); return true;
  }
  async alarm() {
    if (this.due()) return this.tell(this.view());
    const at = +this.get("start", 0); if (at) await this.ctx.storage.setAlarm(at);
  }

  async fetch(req) {
    try {
      const path = new URL(req.url).pathname.slice(5), ip = req.headers.get("cf-connecting-ip") || "local";
      if (this.due() || this.empty()) this.tell(this.view());
      if (path === "live") return this.screen(req);
      if (path === "state" && req.method === "GET") return json(this.view());
      if (req.method !== "POST") throw new Refuse("not_found", 404);
      const text = await req.text();
      if (text.length > 6000) throw new Refuse("too_big", 413);
      let body; try { body = JSON.parse(text); } catch { throw new Refuse("bad"); }
      if (!body || typeof body !== "object") throw new Refuse("bad");
      if (path === "join") return this.join(body, ip);
      if (path === "mine") return json(this.mine(body));
      if (path === "admin") return await this.admin(body, req, ip);
      throw new Refuse("not_found", 404);
    } catch (e) {
      if (e instanceof Refuse) return json({ error: e.code }, e.status);
      console.error(e.stack || e);
      return json({ error: "server" }, 500);
    }
  }

  // A whole venue can share one address, so the limit only stops floods.
  limit(key, max, ms) {
    const now = Date.now(), h = this.hits.get(key);
    if (this.hits.size > 5000) this.hits.clear();
    if (!h || h.until < now) { this.hits.set(key, { n: 1, until: now + ms }); return; }
    if (++h.n > max) throw new Refuse("slow_down", 429);
  }

  join(b, ip) {
    const reqId = typeof b.req === "string" && /^[0-9a-f-]{16,40}$/.test(b.req) ? b.req : null;
    if (!reqId) throw new Refuse("bad");
    const old = this.sql.exec("SELECT id, token FROM entries WHERE req=?", reqId).toArray()[0];
    if (old) return json({ ...old, place: this.place(old.id), view: this.view() });          // a retry gets the same answer
    this.limit("join:" + ip, 120, 60000);
    if (this.get("state", "waiting") !== "open") throw new Refuse("not_open", 409);
    const name = clean(b.name), village = clean(b.village);
    if (!name || !village || name.length > 40 || village.length > 40 || !same(name) || !same(village)) throw new Refuse("bad_name");
    if (typeof b.answers !== "string" || !new RegExp(`^[ABCD-]{${QUESTIONS}}$`).test(b.answers)) throw new Refuse("bad_answers");
    if (this.sql.exec("SELECT COUNT(*) n FROM entries").one().n >= MAX_ENTRIES) throw new Refuse("full", 409);
    let id;
    if (b.src === "paper") {
      if (typeof b.sheet !== "string" || !/^K\d{4}$/.test(b.sheet) || +b.sheet.slice(1) < 1 || +b.sheet.slice(1) > 4095) throw new Refuse("bad_sheet");
      id = b.sheet;
      if (this.sql.exec("SELECT 1 FROM entries WHERE id=?", id).toArray().length) throw new Refuse("sheet_used", 409);
    } else if (b.src === "phone") {
      const n = +this.get("phone", 0) + 1; id = "P" + String(n).padStart(4, "0");
    } else throw new Refuse("bad");
    const who = same(name) + "|" + same(village);
    if (this.sql.exec("SELECT 1 FROM entries WHERE who=?", who).toArray().length) throw new Refuse("name_used", 409);
    const token = hex(16);
    if (b.src === "phone") this.set("phone", +id.slice(1));
    const built = b.answers.replace(/-/g, "").length, helped = b.src === "phone" && Number.isInteger(b.helped) ? Math.min(built, Math.max(0, b.helped)) : 0;
    this.sql.exec("INSERT INTO entries (id, name, village, who, src, answers, token, req, at, helped) VALUES (?,?,?,?,?,?,?,?,?,?)", id, name, village, who, b.src, b.answers, token, reqId, Date.now(), helped);
    const view = this.view();
    this.tell({ ...view, joined: { id, name } });
    if (b.src === "paper") this.othersChanged();
    return json({ id, token, place: this.place(id), view }, 201);
  }
  // This wheel's number in order of arrival; it moves up only if the organiser removes an earlier wheel.
  place(id) { return this.sql.exec("SELECT COUNT(*) n FROM entries WHERE rowid <= (SELECT rowid FROM entries WHERE id=?)", id).one().n; }

  key() { const k = String(this.env.ANSWER_KEY || "").replace(/[^A-Da-d]/g, "").toUpperCase(); return k.length === QUESTIONS ? k : null; }
  spins() { return JSON.parse(this.get("spins", "[]")); }
  // Points: 1 for each spoke built, 1 for each right answer, 10 each time the Sun wheel lands on your circle.
  // The surprise, shown only at the end: 1 for every 4 spokes decided without the wheel's guess.
  // Worked out when needed, never stored: correcting the key corrects every score.
  ranked() {
    const key = this.key(), spins = this.spins();
    const all = this.sql.exec("SELECT id, name, village, src, answers, at, helped FROM entries").toArray().map(e => {
      let built = 0, right = 0;
      for (let i = 0; i < QUESTIONS; i++) { if (e.answers[i] !== "-") built++; if (key && e.answers[i] === key[i]) right++; }
      const sun = SUN * spins.filter(s => e.answers[s.q] === s.a).length;
      const own = built - e.helped >> 2;
      return { ...e, built, right, sun, own, score: built + right + sun + own };
    }).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    let rank = 0; all.forEach((e, i) => { if (!i || e.score < all[i - 1].score) rank = i + 1; e.rank = rank; });
    return all;
  }

  // The Sun wheel picks a spoke not used before, then a letter that at least one person coloured there.
  spin(n) {
    const spins = this.spins(), rnd = m => { const lim = 4294967296 - 4294967296 % m; let x; do x = crypto.getRandomValues(new Uint32Array(1))[0]; while (x >= lim); return x % m; };
    if (this.get("state", "waiting") !== "closed") throw new Refuse("not_closed", 409);
    if (n !== spins.length) throw new Refuse("already_spun", 409);   // a double tap never costs a spin
    if (spins.length >= MAX_SPINS) throw new Refuse("enough", 409);
    const all = this.sql.exec("SELECT name, answers FROM entries").toArray(), left = [];
    for (let q = 0; q < QUESTIONS; q++) if (!spins.some(s => s.q === q) && all.some(e => e.answers[q] !== "-")) left.push(q);
    if (!left.length) throw new Refuse("empty", 409);
    const q = left[rnd(left.length)], letters = [..."ABCD"].filter(a => all.some(e => e.answers[q] === a)), a = letters[rnd(letters.length)];
    const names = all.filter(e => e.answers[q] === a).map(e => e.name);
    for (let i = names.length - 1; i > 0; i--) { const j = rnd(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
    this.set("spins", JSON.stringify([...spins, { q, a, hits: names.length, names: names.slice(0, 12) }]));
  }

  // Twin wheels: the two most alike wheels from different villages. Village cup: best average, three wheels or more.
  awards() {
    const all = this.ranked().sort((a, b) => a.at - b.at).map(e => {
      const m = [0, 0, 0]; for (let q = 0; q < QUESTIONS; q++) { const a = "ABCD".indexOf(e.answers[q]); if (a >= 0) m[q >> 3] |= 1 << ((q & 7) * 4 + a); }
      return { e, m, v: same(e.village) };
    });
    const ones = x => { x -= x >>> 1 & 0x55555555; x = (x & 0x33333333) + (x >>> 2 & 0x33333333); return Math.imul(x + (x >>> 4) & 0x0f0f0f0f, 0x01010101) >>> 24; };
    let best = 0, pair = null; const groups = new Map();
    for (let i = 0; i < all.length; i++) {
      const x = all[i], g = groups.get(x.v) || { village: x.e.village, n: 0, sum: 0 };
      g.n++; g.sum += x.e.score; groups.set(x.v, g);
      for (let j = 0; j < i; j++) { const y = all[j]; if (x.v === y.v) continue;
        const s = ones(x.m[0] & y.m[0]) + ones(x.m[1] & y.m[1]) + ones(x.m[2] & y.m[2]); if (s > best) { best = s; pair = [y.e, x.e]; } }
    }
    const cup = [...groups.values()].filter(g => g.n >= 3).sort((a, b) => b.sum / b.n - a.sum / a.n || b.n - a.n)[0];
    this.set("awards", JSON.stringify({
      twins: pair && { same: best, who: pair.map(({ name, village }) => ({ name, village })) },
      cup: cup ? { village: cup.village, n: cup.n, avg: Math.round(cup.sum / cup.n) } : null,
    }));
  }

  // What anybody may see. Scores appear only once the organiser reveals them.
  view() {
    const state = this.get("state", "waiting"), v = {
      now: Date.now(), start: +this.get("start", 0) || null,
      state, count: this.sql.exec("SELECT COUNT(*) n FROM entries").one().n,
      places: JSON.parse(this.get("places", "null")) || VILLAGES,
      villages: this.sql.exec("SELECT village v, COUNT(*) n FROM entries GROUP BY village ORDER BY n DESC, v LIMIT 7").toArray(),
      recent: this.sql.exec("SELECT name, src FROM entries ORDER BY at DESC, rowid DESC LIMIT 6").toArray(),
    };
    if (state === "waiting") v.lobby = this.crowd();
    if (state === "open") v.stats = this.stats();
    v.spins = this.spins().map((s, i, l) => i === l.length - 1 ? s : { q: s.q, a: s.a, hits: s.hits });
    if (state === "revealed") {
      v.top = this.ranked().slice(0, TOP).map(({ id, name, village, src, score, rank, built, right, sun, own }) => ({ id, name, village, src, score, rank, built, right, sun, own }));
      v.awards = JSON.parse(this.get("awards", "{}"));
    }
    return v;
  }

  // A phone's own wheels, known by id and token. Their answers and the right answers are sent only after the reveal,
  // and only to somebody who has a wheel here. No other response may ever contain the key.
  mine(b) {
    if (!Array.isArray(b.list) || b.list.length > 60) throw new Refuse("bad");
    const all = this.get("state", "waiting") === "revealed" ? this.ranked() : null, by = new Map((all || []).map(e => [e.id, e])), out = [];
    for (const m of b.list) {
      if (!m || typeof m.id !== "string" || typeof m.token !== "string") continue;
      const e = this.sql.exec("SELECT id, name FROM entries WHERE id=? AND token=?", m.id, m.token).toArray()[0];
      if (e) { const r = by.get(e.id); e.place = this.place(e.id); out.push(r ? { ...e, answers: r.answers, score: r.score, rank: r.rank, built: r.built, right: r.right, sun: r.sun, own: r.own } : e); }
    }
    const res = { mine: out, of: this.sql.exec("SELECT COUNT(*) n FROM entries").one().n }, key = all && out.length ? this.key() : null;
    return key ? { ...res, key } : res;
  }

  async admin(b, req, ip) {
    const pin = String(this.env.ADMIN_PIN || ""), given = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
    if (pin.length < 8) throw new Refuse("no_pin", 503);
    const lock = "pin:" + ip, h = this.hits.get(lock);
    if (h && h.until > Date.now() && h.n >= 10) throw new Refuse("slow_down", 429);
    const dig = s => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)), [x, y] = await Promise.all([dig(pin), dig(given)]);
    // Signed in: after the PIN a browser gets a random pass, so it never has to keep the PIN itself.
    // Only a hash of pass and PIN is stored here; a new PIN in Cloudflare ends every pass.
    const now0 = Date.now(), passes = JSON.parse(this.get("passes", "[]")).filter(p => p.until > now0), isPass = /^s:[0-9a-f]{64}$/.test(given);
    const mark = async t => [...new Uint8Array(await dig(t + "|" + pin))].map(b => b.toString(16).padStart(2, "0")).join("");
    let pass = null;
    if (isPass) { const m = await mark(given); if (!passes.some(p => p.m === m)) throw new Refuse("signed_out", 401); pass = m; }
    else if (!crypto.subtle.timingSafeEqual(x, y)) { this.limit(lock, 1e9, 600000); throw new Refuse("wrong_pin", 401); }
    let fresh = null;
    if (b.do === "login") { fresh = "s:" + hex(32); this.set("passes", JSON.stringify([...passes, { m: await mark(fresh), until: now0 + PASS_DAYS * 864e5 }].slice(-10))); }
    else if (b.do === "logout") { this.set("passes", JSON.stringify(b.all ? [] : passes.filter(p => p.m !== pass))); return json({ bye: true }); }

    const states = { open: "open", close: "closed", reveal: "revealed" };
    if (states[b.do]) {
      if (b.do === "open" && (this.spins().length || this.get("state") === "revealed")) throw new Refuse("spun", 409); // nobody joins after seeing a spin or the right answers
      if (b.do === "reveal") this.awards();
      this.unset("start"); await this.ctx.storage.deleteAlarm();
      this.set("state", states[b.do]); this.tell(this.view());
    } else if (b.do === "countdown") {
      const at = Math.round(b.at), now = Date.now(), st = this.get("state", "waiting");
      if (!(at > now + 3000 && at < now + 400 * 864e5)) throw new Refuse("bad_time");
      if (st === "open" || st === "revealed" || this.spins().length) throw new Refuse("cannot_count", 409);
      this.set("state", "waiting"); this.set("start", at); await this.ctx.storage.setAlarm(at); this.tell(this.view());
    } else if (b.do === "stop_countdown") {
      this.unset("start"); await this.ctx.storage.deleteAlarm(); this.tell(this.view());
    } else if (b.do === "spin") {
      this.spin(b.n); this.tell(this.view());
    } else if (b.do === "unspin") {
      const spins = this.spins();
      if (this.get("state") !== "closed") throw new Refuse("not_closed", 409);
      if (!spins.length || b.n !== spins.length) throw new Refuse("already_spun", 409);
      this.set("spins", JSON.stringify(spins.slice(0, -1))); this.tell(this.view());
    } else if (b.do === "note") {                                   // a line on every open phone; nothing is stored
      const note = clean(b.text); if (!note || note.length > 90) throw new Refuse("bad_text");
      this.tell({ note });
    } else if (b.do === "places") {                                 // the villages offered on the name form
      if (!Array.isArray(b.list) || b.list.length > 200) throw new Refuse("bad");
      const list = [], seen = new Set();
      for (const x of b.list) { const v = clean(x), k = same(v); if (!k || v.length > 40 || seen.has(k)) continue; seen.add(k); list.push(v); }
      this.set("places", JSON.stringify(list.slice(0, 100))); this.tell(this.view());
    } else if (b.do === "edit") {                                   // a misspelt name, or a village typed in two ways
      const name = clean(b.name), village = clean(b.village), rows = typeof b.from === "string" ? this.sql.exec("SELECT id, name FROM entries WHERE village=?", b.from).toArray() : this.sql.exec("SELECT id, name FROM entries WHERE id=?", String(b.id)).toArray();
      if (!rows.length) throw new Refuse("not_found", 404);
      if (!same(village) || village.length > 40 || typeof b.from !== "string" && (!same(name) || name.length > 40)) throw new Refuse("bad_name");
      try { this.ctx.storage.transactionSync(() => { for (const e of rows) { const n = typeof b.from === "string" ? e.name : name; this.sql.exec("UPDATE entries SET name=?, village=?, who=? WHERE id=?", n, village, same(n) + "|" + same(village), e.id); } }); }
      catch { throw new Refuse("name_used", 409); }
      if (this.get("state") === "revealed") this.awards();
      this.tell(this.view());
    } else if (b.do === "remove") {
      if (!this.sql.exec("DELETE FROM entries WHERE id=? RETURNING id", String(b.id)).toArray().length) throw new Refuse("not_found", 404);
      if (this.get("state") === "revealed") this.awards();
      this.tell(this.view());
    } else if (b.do === "reset") {
      if (b.confirm !== "DELETE ALL") throw new Refuse("confirm");
      await this.ctx.storage.deleteAlarm();
      this.ctx.storage.transactionSync(() => { this.sql.exec("DELETE FROM entries"); this.sql.exec("DELETE FROM live"); this.sql.exec("DELETE FROM meta WHERE k NOT IN ('places', 'passes')"); });
      this.tell(this.view());
    } else if (b.do !== "list" && b.do !== "login") throw new Refuse("bad");
    if (this.empty()) this.tell(this.view());
    const all = this.ranked();
    return json({ ...this.view(), key: !!this.key(), screens: this.ctx.getWebSockets().length, lobby: this.crowd().n, entries: all, typed: this.sql.exec("SELECT village v, COUNT(*) n FROM entries GROUP BY village ORDER BY village").toArray(), ...(fresh ? { pass: fresh } : {}) });
  }

  screen(req) {
    if (req.headers.get("upgrade") !== "websocket") throw new Refuse("not_found", 404);
    if (this.ctx.getWebSockets().length >= MAX_SCREENS) throw new Refuse("full", 503);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].send(JSON.stringify(this.view()));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  tell(v) { const s = JSON.stringify(v); for (const w of this.ctx.getWebSockets()) try { w.send(s); } catch {} }

  // The lobby: who is waiting on an open screen. Nothing is stored; closing the page puts the lamp out.
  crowd() {
    const by = new Map(), near = new Map();
    for (const w of this.ctx.getWebSockets()) {
      const a = w.readyState === 1 && w.deserializeAttachment(); if (!a || !a.name) continue;
      const k = same(a.name) + "|" + same(a.village), o = by.get(k); if (!o || a.at < o.at) by.set(k, a);
    }
    const all = [...by.values()].sort((a, b) => b.at - a.at);
    for (const a of all) { const g = near.get(same(a.village)) || { v: a.village, n: 0 }; g.n++; near.set(same(a.village), g); }
    return { n: all.length, names: all.slice(0, 24).map(a => a.name), villages: [...near.values()].sort((a, b) => b.n - a.n).slice(0, 7).map(g => g.v) };
  }
  // Many people arrive together, so changes go out at most twice a second.
  crowdChanged() {
    if (this.soon || this.get("state", "waiting") !== "waiting") return;
    this.soon = setTimeout(() => { this.soon = null; if (this.get("state", "waiting") === "waiting") this.tell({ lobby: this.crowd() }); }, 500);
  }

  // How many wheels chose each of the four answers, question by question. Only the first answer of each wheel counts.
  // It never says how many were right: beside these numbers that would give the key away.
  stats() { const s = JSON.parse(this.get("told", "null")); return s && s.c ? s : null; }
  countOthers() {
    const c = Array.from({ length: QUESTIONS }, () => [0, 0, 0, 0]);
    for (const { a } of this.sql.exec("SELECT first a FROM live UNION ALL SELECT answers a FROM entries WHERE src='paper'"))
      for (let q = 0; q < QUESTIONS; q++) { const k = "ABCD".indexOf(a[q]); if (k >= 0) c[q][k]++; }
    const now = JSON.stringify({ c });
    if (now === this.get("told", "null")) return;
    this.set("told", now); this.tell({ stats: this.stats() });
  }
  othersChanged() {
    if (this.counting) return;
    this.counting = setTimeout(() => { this.counting = null; if (this.get("state", "waiting") === "open") this.countOthers(); }, 2500);
  }
  // A phone sends all its first answers each time, so nothing is lost when the signal comes and goes.
  firsts(w, d) {
    if (typeof d.run !== "string" || !/^[0-9a-f-]{16,40}$/.test(d.run) || typeof d.firsts !== "string" || !new RegExp(`^[ABCD-]{${QUESTIONS}}$`).test(d.firsts)) return;
    if (this.due()) this.tell(this.view());
    const at = w.deserializeAttachment() || { n: 0 }, sent = at.sent || 0, runs = at.runs || 0;
    if (sent >= 800 || this.get("state", "waiting") !== "open") return;
    const old = this.sql.exec("SELECT first FROM live WHERE run=?", d.run).toArray()[0];
    if (!old && (runs >= 30 || this.sql.exec("SELECT COUNT(*) n FROM live").one().n >= MAX_ENTRIES)) return;
    w.serializeAttachment({ ...at, sent: sent + 1, runs: runs + (old ? 0 : 1) });
    const first = old ? [...old.first].map((c, i) => c === "-" ? d.firsts[i] : c).join("") : d.firsts;
    if (old && old.first === first) return;
    this.sql.exec("INSERT INTO live VALUES (?,?) ON CONFLICT(run) DO UPDATE SET first=excluded.first", d.run, first);
    this.othersChanged();
  }
  webSocketMessage(w, m) {
    if (typeof m !== "string" || m.length > 600) return;
    let d; try { d = JSON.parse(m); } catch { return; }
    if (!d || typeof d !== "object") return;
    if ("firsts" in d) return this.firsts(w, d);
    if (!("lobby" in d)) return;
    const old = w.deserializeAttachment() || { n: 0 }; if (old.n >= 40) return;
    const l = d.lobby && typeof d.lobby === "object" ? d.lobby : {}, name = clean(l.name), village = clean(l.village);
    const ok = same(name) && same(village) && name.length <= 40 && village.length <= 40;
    w.serializeAttachment({ ...old, n: old.n + 1, at: old.at || Date.now(), name: ok ? name : "", village: ok ? village : "" });
    this.crowdChanged();
  }
  webSocketClose(w) { const a = w.deserializeAttachment(); try { w.close(); } catch {} if (a && a.name) this.crowdChanged(); }
  webSocketError(w) { const a = w.deserializeAttachment(); if (a && a.name) this.crowdChanged(); }
}
