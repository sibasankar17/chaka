// Keeps the game itself on the phone, so that it opens with a weak signal or none. Voices and pictures are kept by the page.
// The build fills in the first line. A worker also reads that line in the sw.js of a newer version, to try that one first.
const NAME = "__NAME__", VERSION = "__VERSION__", FILES = [/*FILES*/];
const WAIT = 3000, root = new URL("./", self.location).pathname, boxOf = version => `${NAME}-game-${version}`;

self.addEventListener("install", e => e.waitUntil(collect(VERSION, FILES).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(boxOf("")) && k !== boxOf(VERSION)) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== self.location.origin || !u.pathname.startsWith(root)) return;
  if (e.request.mode !== "navigate") e.respondWith(part(e.request));
  else if (u.pathname === root || u.pathname === root + "index.html") e.respondWith(page(e));
});

const load = async file => { const r = await fetch(new Request(file, { cache: "no-cache" })); if (!r.ok) throw Error(`${file}: ${r.status}`); return r; };
/** Fetches a version into a box of its own and returns its page. The page goes in last, so a box with a page is whole. */
async function collect(version, files) {
  const box = await caches.open(boxOf(version)), had = await box.match("./"); if (had) return had;
  const fresh = await load("./"), needs = [...(await fresh.clone().text()).matchAll(/(?:src|href)="(?:\.\/)?(assets\/[^"]+)"/g)].map(m => m[1]);
  if (!needs.length || needs.some(f => !files.includes(f))) throw Error("this page belongs to another version");      // the web host is just being updated
  await Promise.all(files.filter(f => f !== "./").map(async f => { if (!await box.match(f)) await box.put(f, await load(f)); }));
  await box.put("./", fresh); return box.match("./");
}
/** The page of the version that is on the web now, as soon as all its parts are here. */
async function newest() {
  const line = await (await load(self.location.href)).text(), [, version] = line.match(/VERSION = "(\w+)"/), [, files] = line.match(/FILES = (\[[^\]]*\])/);
  return collect(version, JSON.parse(files));
}
/** The newest version that is whole on this phone. It may be newer than this worker, which is replaced only a moment later. */
async function kept() {
  for (const k of (await caches.keys()).filter(k => k.startsWith(boxOf(""))).reverse()) { const hit = await (await caches.open(k)).match("./"); if (hit) return hit; }
}
async function page(e) {
  const old = await kept(), fresh = newest(); e.waitUntil(fresh.catch(() => {}));
  if (!old) return fresh.catch(() => fetch(e.request));      // the phone has thrown our box away
  return await Promise.race([fresh.catch(() => null), new Promise(r => setTimeout(r, WAIT))]) || old;
}
/** Everything else: from the phone if it is there. */
async function part(request) {
  const hit = await (await caches.open(boxOf(VERSION))).match(request) || await caches.match(request), range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") || "");
  if (!hit) return fetch(request);
  if (!range) return hit;
  // some phones play a clip only if they get exactly the piece they asked for
  const all = await hit.blob(), from = +range[1], to = Math.min(range[2] ? +range[2] : all.size, all.size - 1);
  if (from > to) return new Response(null, { status: 416, headers: { "content-range": `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1, all.type), { status: 206, headers: { "content-type": all.type, "content-length": to - from + 1, "content-range": `bytes ${from}-${to}/${all.size}` } });
}
