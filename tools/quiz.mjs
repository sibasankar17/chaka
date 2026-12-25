// npm run quiz -- new | check | dev | build | voice <name>. The commands are in commands.ts; Vite reads TypeScript for us.
import { runnerImport } from "vite";

try { const { module } = await runnerImport("/tools/commands.ts", { root: process.cwd(), configFile: false, logLevel: "error" }); process.exitCode = await module.run(process.argv.slice(2)); }
catch (e) { console.error(process.env.DEBUG ? e : e.message); process.exitCode = 1; }
