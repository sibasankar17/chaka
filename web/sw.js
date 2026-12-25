// Keeps the game itself on the phone, so it opens with a weak signal or none. Voices are kept by the page.
const KEEP = "game-1", FILES = ["./", "font/or.woff2", "font/la.woff2"], WAIT = 3000;
const root = new URL("./", self.location).pathname;
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(KEEP).then(async c => {
  await Promise.all(FILES.map(f => c.add(new Request(f, { cache: "no-cache" }))));
  const html = await (await c.match("./")).text();   // the scripts this page asks for, with their version
  await Promise.all([...html.matchAll(/<script src="([^"]+)"/g)].map(m => c.add(m[1])));
})); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin) return;
  const page = e.request.mode === "navigate" && (u.pathname === root || u.pathname === root + "index.html");
  const part = u.pathname === root + "config.js" || u.pathname === root + "qr-v3.js" || u.pathname === root + "stories.js" || u.pathname.startsWith(root + "font/");
  if (page || part) e.respondWith(serve(e, page, u));
});
async function serve(e, page, u) {
  const c = await caches.open(KEEP);
  if (!page) {                                       // a new version has a new address, so a kept part is never stale
    const old = await c.match(e.request); if (old) return old;
    const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request, r.clone())); return r;
  }
  const old = await c.match("./"), fresh = fetch(new Request(root, { cache: "no-cache" }));
  const kept = fresh.then(r => r.ok ? renew(c, r.clone()) : 0).catch(() => {}); e.waitUntil(kept);
  if (!old) return fresh;
  return Promise.race([fresh.then(r => r.ok ? r : old, () => old), new Promise(r => setTimeout(() => r(old), WAIT))]).then(r => r.clone());
}
// A new page is kept only together with all its scripts; until then the old set stays whole.
async function renew(c, r) {
  const html = await r.clone().text(), need = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => new URL(m[1], self.location).href);
  for (const n of need) if (!await c.match(n)) await c.add(n);
  await c.put("./", r);
  for (const k of await c.keys()) if (/\.js$/.test(new URL(k.url).pathname) && !need.includes(k.url)) await c.delete(k);
}
