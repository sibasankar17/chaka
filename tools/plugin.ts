// Hands the chosen quiz to the framework at build time: its content, its own look, and which options are on.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Plugin, PreviewServer, UserConfig, ViteDevServer } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { TOP, loadQuiz, type Loaded } from "./load";

const web = resolve(TOP, "web");

const mark = (...parts: (string | Buffer)[]) => { const h = createHash("sha1"); for (const p of parts) h.update(p); return h.digest("hex").slice(0, 8); };
const filesIn = (dir: string, end = "") => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith(end)).sort() : [];

/** Every voice, sound and picture carries a version made from its contents, so phones fetch again only what really changed. */
const stamps = (pub: string, dir: string, end: string, before = "") => filesIn(resolve(pub, dir), end).map(f => [before + f.slice(0, -end.length), mark(readFileSync(resolve(pub, dir, f))).slice(0, 6)] as const);

/** The page's config.js: the quiz's own, or one for demo mode. */
function configOf(l: Loaded) {
  const file = resolve(l.dir, "public/config.js"), own = existsSync(file);
  return { own, text: own ? readFileSync(file, "utf8") : "// Address of the quiz server. Empty = demo mode: sample people, nothing saved.\nconst API=\"\";\n" };
}

/** `virtual:quiz` hands the content over; `virtual:look` holds the quiz's own drawings and sounds, `virtual:screens` its own screens. */
function handOver(first: Loaded): Plugin {
  let now = first; const own = (id: string) => resolve(first.dir, id.replace("\0virtual:", "") + ".ts"), key = JSON.stringify(first.quiz.options);
  return {
    name: "hand-over-quiz",
    buildStart() { if (now.mistakes.length) this.error(`${now.quiz.name} has mistakes:\n${now.mistakes.join("\n")}`); },
    resolveId: id => /^virtual:(quiz|look|screens)$/.test(id) ? "\0" + id : undefined,
    load(id) {
      if (id === "\0virtual:quiz") return `export default ${JSON.stringify(now.quiz)};`;
      if (id === "\0virtual:look" || id === "\0virtual:screens") return existsSync(own(id)) ? `export { default } from ${JSON.stringify(own(id))};` : "export default {};";
    },
    transformIndexHtml(html) {
      const { page: p, title, options } = now.quiz, link = (s: string) => ({ tag: "link", attrs: Object.fromEntries(new URLSearchParams(s)) as Record<string, string>, injectTo: "head" as const });
      return { html: html.replace("<html>", `<html lang="${/organiser/.test(html) ? "en" : p.lang}">`).replace("<title></title>", `<title>${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>`), tags: [
        { tag: "meta", attrs: { name: "theme-color", content: p.colour }, injectTo: "head" as const },
        ...(p.icon ? [link(`rel=icon&href=${p.icon}&type=image/png`), link(`rel=apple-touch-icon&href=${p.icon}`)] : []),
        ...(options.together ? [{ tag: "script", attrs: { src: "config.js?v=" + mark(configOf(first).text) }, injectTo: "head" as const }] : []),
        ...p.preload.map(f => ({ tag: "link", attrs: { rel: "preload", href: f, as: "font", type: "font/woff2", crossorigin: true }, injectTo: "head" as const })),
      ] };
    },
    /** Saving a file of the quiz updates the page; a mistake is shown on it with file and line. */
    configureServer(server) {
      server.watcher.add(first.dir);
      const again = async (path: string) => {
        if (!now.sources.includes(path) && !(path.startsWith(first.dir) && /questions\.md$|quiz\.ts$/.test(path))) return;
        try {
          now = await loadQuiz(first.quiz.name, dirname(first.dir)); if (JSON.stringify(now.quiz.options) !== key) return void server.restart();
          const m = server.moduleGraph.getModuleById("\0virtual:quiz"); if (m) server.moduleGraph.invalidateModule(m);
          server.ws.send(now.mistakes.length ? { type: "error", err: { message: now.mistakes.join("\n"), stack: "" } } : { type: "full-reload" });
        } catch (e) { server.ws.send({ type: "error", err: { message: String(e), stack: "" } }); }
      };
      server.watcher.on("change", p => void again(p)); server.watcher.on("add", p => void again(p));
      if (now.mistakes.length) server.config.logger.error(now.mistakes.join("\n"));
    },
  };
}

/** The page's modules do nothing by being loaded that anybody would miss, so one that an option switched off, and nothing uses, is left out as a whole. */
const onlyWhatIsUsed = (): Plugin => ({ name: "only-what-is-used", apply: "build",
  transform: (code, id) => id.startsWith(resolve(web, "src")) && /[/](game|services|ui)[/][^?]*[.](ts|svelte)$/.test(id) ? { code, map: null, moduleSideEffects: false } : undefined });

/** Writes sw.js with the list of everything the game needs to open without a signal, and a version made from its contents. */
function offline(l: Loaded): Plugin {
  return { name: "offline", apply: "build", generateBundle: { order: "post", handler(_, bundle) {
    const { page: p, options, name } = l.quiz, pub = resolve(l.dir, "public"), config = configOf(l), page = bundle["index.html"];
    if (page?.type !== "asset") return this.error("the page is missing, so sw.js cannot be written");
    if (options.together && !config.own) this.emitFile({ type: "asset", fileName: "config.js", source: config.text });
    const own = [...(p.icon ? [p.icon] : []), ...filesIn(resolve(pub, "font")).map(f => "font/" + f)];
    const parts = Object.keys(bundle).filter(f => /\.(js|css)$/.test(f) && !/organiser/.test(f)).sort();      // their names change with their contents
    const files = ["./", ...(options.together ? ["config.js?v=" + mark(config.text)] : []), ...own, ...parts];
    const version = mark(String(page.source), files.join(), ...own.filter(f => existsSync(resolve(pub, f))).map(f => readFileSync(resolve(pub, f))));
    this.emitFile({ type: "asset", fileName: "sw.js", source: readFileSync(resolve(web, "sw.js"), "utf8").replace("__NAME__", name).replace("__VERSION__", version).replace("[/*FILES*/]", JSON.stringify(files)) });
  } } };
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

export async function configFor(name: string, mode: string, quizzes?: string): Promise<UserConfig> {
  const l = await loadQuiz(name, quizzes), pub = resolve(l.dir, "public"), o = l.quiz.options, port = +(process.env.QUIZ_PORT || 5173);
  const on = { TOGETHER: o.together, SECRET: o.secret, SUNWHEEL: o.sunwheel, GROUPS: o.groups, OTHERS: o.others, HELP: o.help, TWICE: o.twice.length > 0,
    STORIES: l.quiz.questions.some(q => q.story), VOICES: !!l.quiz.voices, PICTURES: !!l.quiz.pictures, HOOKS: mode === "hooks" };
  return {
    root: web, base: "./", publicDir: existsSync(pub) ? pub : false, cacheDir: resolve(TOP, "node_modules/.vite", name),
    plugins: [handOver(l), svelte({ configFile: resolve(TOP, "svelte.config.js") }), testServerOnly(), onlyWhatIsUsed(), offline(l)],
    // an option that is off is a constant false, and whatever hangs on it is left out of the page
    define: { ...Object.fromEntries(Object.entries(on).map(([k, v]) => ["ON_" + k, String(v)])),
      VOICE_V: JSON.stringify(Object.fromEntries([...stamps(pub, "voice/f", ".mp3", "f/"), ...stamps(pub, "voice/m", ".mp3", "m/"), ...stamps(pub, "snd", ".mp3")])),
      ART_V: JSON.stringify(Object.fromEntries(stamps(pub, "art", ".webp"))) },
    build: { outDir: resolve(TOP, "dist", name), emptyOutDir: true, target: "es2022", assetsInlineLimit: 0,
      rolldownOptions: { input: [resolve(web, "index.html"), ...(o.together ? [resolve(web, "organiser.html")] : [])] } },
    preview: { host: true, port: +(process.env.QUIZ_PORT || 8080), strictPort: true },
    server: { host: true, port, strictPort: true,
      // the dev server is open to the LAN: it hands out the game's own folders and nothing else
      fs: { allow: ["web", "engine", "node_modules", `quizzes/${name}`].map(d => resolve(TOP, d)) } },
  };
}
