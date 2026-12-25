import { defineConfig } from "vitest/config";
export default defineConfig({ root: process.cwd(), cacheDir: "node_modules/.vite/tests", test: { include: ["tests/unit/**/*.test.ts"], testTimeout: 30000 } });
