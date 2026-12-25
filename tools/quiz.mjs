// npm run quiz -- new | check | dev | build | voice <name> · totp. The commands are in commands.ts; Vite reads TypeScript for us.
import { runnerImport } from "vite";

// before anything is read: reading TypeScript would otherwise set it to "development", and the finished page would be a slow one without its worker
if (process.argv[2] === "build") process.env.NODE_ENV = "production";
try { const { module } = await runnerImport("/tools/commands.ts", { root: process.cwd(), configFile: false, logLevel: "error" }); process.exitCode = await module.run(process.argv.slice(2)); }
catch (e) { console.error(process.env.DEBUG ? e : e.message); process.exitCode = 1; }
