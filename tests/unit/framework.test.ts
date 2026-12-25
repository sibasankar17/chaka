// FW-6, FW-7: the framework knows no quiz. No Odia, no name out of Konark, no wheel.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const PARTS = ["engine", "server/src", "web/src", "web/index.html", "web/organiser.html", "web/sw.js", "tools"];
const files = PARTS.flatMap(p => /\.\w+$/.test(p) ? [p] : readdirSync(p, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => relative(".", join(f.parentPath, f.name))));
/** Every line that holds the word, as "file:line: text". */
const find = (word: RegExp, skip: readonly string[] = []) => files.filter(f => !skip.includes(f)).flatMap(f =>
  readFileSync(f, "utf8").split("\n").flatMap((l, i) => word.test(l) ? [`${f}:${i + 1}: ${l.trim().slice(0, 120)}`] : []));

describe("the framework knows no quiz: FW-6 FW-7", () => {
  it("looks at all of it", () => { expect(files.length).toBeGreaterThan(60); });
  it("no Odia", () => { expect(find(/[\u0B00-\u0B7F]/)).toEqual([]); });
  // vite.config.ts is not searched: it names the quiz that is built when none is asked for
  it("no name out of Konark", () => { expect(find(/konark|chaka|sun ?wheel|sun temple|ramachandi|odia|odisha|sutar|veena|mardala|ghanta/i)).toEqual([]); });
  // left out: the example questions of `quiz new`, which happen to ask about a wheel, and the names the older suites call
  it("no wheel: it is Konark's own (user, 25 December)", () => { expect(find(/wheel|\bspokes?\b/i, ["tools/example.md", "web/src/game/testhooks.ts"])).toEqual([]); });
});
