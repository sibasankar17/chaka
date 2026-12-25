import { defineConfig } from "vitest/config";
// Needs the container, root there and nothing beside it: PHONES=100 npm run test:load
export default defineConfig({ root: process.cwd(), cacheDir: "/tmp/quiz-vitest", test: { include: ["tests/load/*.test.ts"], testTimeout: 1500000, hookTimeout: 90000, disableConsoleIntercept: true } });
