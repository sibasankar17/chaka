import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const top = import.meta.dirname, web = resolve(top, "web"), pub = resolve(web, "public");
// Voices and pictures carry a version made from their contents, so phones fetch again only what really changed.
const stamp = (...lists: [string, RegExp][]) => {
  const h = createHash("sha1");
  for (const [dir, like] of lists) for (const f of readdirSync(resolve(pub, dir)).filter(f => like.test(f)).sort()) h.update(readFileSync(resolve(pub, dir, f)));
  return JSON.stringify(h.digest("hex").slice(0, 8));
};

/** Writes sw.js with the list of everything the game needs to open without a signal. */
function offline(): Plugin {
  return { name: "offline", apply: "build", generateBundle(_, bundle) {
    const parts = Object.keys(bundle).filter(f => /\.(js|css)$/.test(f) && !/organiser/.test(f)).sort();
    const page = bundle["index.html"], html = page?.type === "asset" ? String(page.source) : "", files = ["./", "config.js", "font/or.woff2", "font/la.woff2", ...parts];
    const version = createHash("sha1").update(html + parts.join() + readFileSync(resolve(pub, "config.js"))).digest("hex").slice(0, 8);
    this.emitFile({ type: "asset", fileName: "sw.js", source: readFileSync(resolve(web, "sw.js"), "utf8").replace("__VERSION__", version).replace("[/*FILES*/]", JSON.stringify(files)) });
  } };
}

/** Pages served from here never talk to the live game: a test server on the same host (QUIZ_SERVER_PORT), or demo mode. */
function testServerOnly(): Plugin {
  const use = (server: ViteDevServer | PreviewServer) => { server.middlewares.use((req, res, next) => {
    if (req.url?.split("?")[0] !== "/config.js") return next();
    const port = process.env.QUIZ_SERVER_PORT, api = port ? `http://${(req.headers.host ?? "localhost").replace(/:\d+$/, "")}:${port}` : "";
    res.setHeader("content-type", "text/javascript"); res.setHeader("cache-control", "no-store"); res.end(`const API=${JSON.stringify(api)};\n`);
  }); };
  return { name: "test-server-only", apply: "serve", configureServer: use, configurePreviewServer: use };
}

export default defineConfig({
  root: web, base: "./",
  plugins: [svelte({ configFile: resolve(top, "svelte.config.js") }), testServerOnly(), offline()],
  define: { VOICE_V: stamp(["voice/f", /mp3$/], ["voice/m", /mp3$/], ["snd", /mp3$/]), ART_V: stamp(["art", /webp$/]) },
  build: { outDir: resolve(top, "dist"), emptyOutDir: true, target: "es2022", assetsInlineLimit: 0,
    rolldownOptions: { input: [resolve(web, "index.html"), resolve(web, "organiser.html")] } },
  preview: { host: true, port: 8080, strictPort: true },
  server: { host: true, port: 5173, strictPort: true,
    // the dev server is open to the LAN: it hands out the game's own folders and nothing else
    fs: { allow: ["web", "data", "engine", "node_modules"].map(d => resolve(top, d)) } },
});
