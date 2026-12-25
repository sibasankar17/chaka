import { defineConfig } from "vitest/config";
// Needs the container and root there: npm run test:server
export default defineConfig({ root: process.cwd(), cacheDir: "/tmp/quiz-vitest", test: { include: ["tests/server/*.test.ts"], fileParallelism: false, testTimeout: 90000, hookTimeout: 90000 } });
