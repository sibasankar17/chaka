import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const web = resolve(import.meta.dirname, "web"), pub = resolve(web, "public");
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

export default defineConfig({
  root: web, base: "./",
  plugins: [svelte(), offline()],
  define: { VOICE_V: stamp(["voice/f", /mp3$/], ["voice/m", /mp3$/], ["snd", /mp3$/]), ART_V: stamp(["art", /webp$/]) },
  build: { outDir: resolve(import.meta.dirname, "dist"), emptyOutDir: true, target: "es2022", assetsInlineLimit: 0,
    rolldownOptions: { input: [resolve(web, "index.html"), resolve(web, "organiser.html")] } },
  server: { host: true, port: 5173, strictPort: true },
});
