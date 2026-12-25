import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { readQuestions } from "../../engine/read";
import { SIZE } from "../../engine/rules";
import { loadQuiz } from "../../tools/load";
import { configFor } from "../../tools/plugin";

const GOOD = `# Rivers

1. Which river flows through Delhi?
- Ganga
- Yamuna *
- Godavari
> It rises at a glacier
> and joins the Ganga.

2. Where does the Ganga end?
- Bay of Bengal *
- Arabian Sea

3. A question over
two lines?
- One \\*
- Two *
`;
const base = mkdtempSync(join(tmpdir(), "quizzes-")); let count = 0;
/** A quiz folder of its own, and what is wrong with it. */
async function quiz(md: string, ts = "", files: string[] = []) {
  const name = "q" + ++count, dir = join(base, name); mkdirSync(dir); writeFileSync(join(dir, "questions.md"), md); if (ts) writeFileSync(join(dir, "quiz.ts"), ts);
  for (const f of files) { mkdirSync(join(dir, "public", f, ".."), { recursive: true }); writeFileSync(join(dir, "public", f), "x"); }
  return { name, at: `quizzes/${name}/`, ...await loadQuiz(name, base) };
}
/** Changes one line of the good file (1 = first). */
const line = (n: number, text: string) => GOOD.split("\n").map((l, i) => i === n - 1 ? text : l).join("\n");
const off = (n: number) => GOOD.split("\n").filter((_, i) => i !== n - 1).join("\n");

describe("reading questions.md", () => {
  it("FW-1 a folder with only questions.md is a complete quiz", async () => {
    const { quiz: q, mistakes } = await quiz(GOOD);
    expect(mistakes).toEqual([]); expect(q.title).toBe("Rivers"); expect(q.header).toEqual(["Rivers", ""]);
    expect(q.questions).toEqual([
      { ask: "Which river flows through Delhi?", options: ["Ganga", "Yamuna", "Godavari"], right: 1, story: "It rises at a glacier and joins the Ganga." },
      { ask: "Where does the Ganga end?", options: ["Bay of Bengal", "Arabian Sea"], right: 0, story: null },
      { ask: "A question over two lines?", options: ["One *", "Two"], right: 1, story: null },
    ]);
    expect(q.words.play.board).toBeTruthy(); expect(q.words).not.toHaveProperty("event"); expect(q.words).not.toHaveProperty("sun");
  });
  it("notes are skipped and do not move the line numbers", () => {
    const r = readQuestions("<!-- a\nnote -->\n# T\n\n1. A?\n- x *\n- y\n<!-- - z * -->\n2. B?\n- x *\n- y\n3. C?\n- x *\n- y\n- y");
    expect(r.questions.map(q => q.options.length)).toEqual([2, 2, 3]); expect(r.mistakes).toEqual([{ file: "questions.md", line: 15, text: expect.stringContaining("same answer twice") }]);
  });
  it("FW-8 each quiz has its own names in the phone's storage", async () => {
    expect((await quiz(GOOD)).quiz.storage).toBe(`q${count}-`); expect((await loadQuiz("konark")).quiz.storage).toBe("chaka-");
  });
  it("the two quizzes of the repository have no mistakes", async () => {
    for (const [name, n] of [["konark", 24], ["rivers", 8]] as const) { const l = await loadQuiz(name); expect(l.mistakes).toEqual([]); expect(l.quiz.questions.length).toBe(n); }
  });
});

describe("FW-3 every mistake is named with its file and line", () => {
  const cases: [string, string, number, string][] = [
    ["no title", line(1, ""), 1, "title is missing"],
    ["an empty title", line(1, "#"), 1, "title is empty"],
    ["a second title", line(9, "# Again"), 9, "a second title"],
    ["no right answer", line(11, "- Bay of Bengal"), 10, "question 2 has no right answer"],
    ["two right answers", line(12, "- Arabian Sea *"), 12, "question 2 has two right answers; the first is in line 11"],
    ["the same answer twice", line(6, "- Ganga"), 6, "same answer twice"],
    ["an empty answer", line(6, "-"), 6, "an empty answer"],
    ["wrong numbering", line(10, "3. Where does the Ganga end?"), 10, "question 2 is expected here, not 3"],
    ["a question without text", line(10, "2."), 10, "question 2 has no text"],
    ["one answer", off(12), 10, "question 2 has 1 answers; at least 2"],
    ["five answers", line(13, "- c\n- d\n- e"), 15, "question 2 has more than 4 answers"],
    ["an answer before the first question", line(2, "- lost"), 2, "before the first question"],
    ["a story before the first question", line(2, "> lost"), 2, "before the first question"],
    ["an answer after the story", line(9, "- late"), 9, "after the story"],
    ["an empty story", line(13, ">"), 13, "an empty story"],
    ["text that is nothing", line(13, "\nlost words"), 14, "not understood"],
    ["the same question twice", line(10, "2. Which river flows through Delhi?"), 10, "same question as in line 3"],
  ];
  it.each(cases)("%s", async (_, md, n, text) => {
    const { mistakes, at } = await quiz(md); expect(mistakes).toHaveLength(1);
    expect(mistakes[0]).toMatch(`${at}questions.md:${n}: `); expect(mistakes[0]).toContain(text);
  });
  it("FW-2 3 to 40 questions", async () => {
    const many = (n: number) => "# T\n" + Array.from({ length: n }, (_, i) => `${i + 1}. Q${i}?\n- a *\n- b\n`).join("");
    for (const n of [SIZE.least, SIZE.most]) expect((await quiz(many(n))).mistakes).toEqual([]);
    const few = await quiz(many(2)), lots = await quiz(many(41));
    expect(few.mistakes).toEqual([`${few.at}questions.md:8: 2 questions; at least 3 are needed`]);
    expect(lots.mistakes).toEqual([`${lots.at}questions.md:122: more than 40 questions`]);
  });
  it("a missing picture and a missing clip", async () => {
    const ts = `export default {\n  voices: { speakers: ["f"], clips: ["02", "a1"] },\n  pictures: { story: ["s01", "s02", "s03"], more: ["rim"] },\n  effects: ["wood"],\n};`;
    const l = await quiz(GOOD, ts, ["art/s01.webp", "art/s03.webp", "art/rim.webp", "voice/f/a1.mp3", "snd/wood.mp3"]);
    expect(l.mistakes).toEqual([`${l.at}questions.md:10: ${l.at}public/art/s02.webp is missing`, `${l.at}questions.md:10: ${l.at}public/voice/f/02.mp3 is missing`]);
    const none = await quiz(GOOD, ts, ["art/s01.webp", "art/s02.webp", "art/s03.webp", "voice/f/02.mp3"]);
    expect(none.mistakes.map(m => m.replace(none.at, ""))).toEqual([`quiz.ts:3: ${none.at}public/art/rim.webp is missing`, `quiz.ts:2: ${none.at}public/voice/f/a1.mp3 is missing`, `quiz.ts:4: ${none.at}public/snd/wood.mp3 is missing`]);
  });
  it("a folder without questions.md", async () => { await expect(loadQuiz("nothing", base)).rejects.toThrow("quizzes/nothing/questions.md is missing"); });
});

describe("options that do not work together stop the build and say why", () => {
  const options = (o: string) => `export default {\n  options: {\n    ${o}\n  },\n};`, hidden = GOOD.replace(/ \*$/gm, "");
  it.each(["sunwheel", "groups", "others"])("%s needs together", async o => {
    const l = await quiz(GOOD, options(`${o}: true,`)); expect(l.mistakes).toEqual([`${l.at}quiz.ts:3: “${o}” works only with “together”`]);
  });
  it("secret needs together", async () => { const l = await quiz(hidden, options("secret: true,")); expect(l.mistakes).toEqual([`${l.at}quiz.ts:3: “secret” works only with “together”`]); });
  it("twice needs a story, a question that exists, and secret answers", async () => {
    const l = await quiz(hidden, options("together: true, secret: true, twice: [1, 2, 9],"));
    expect(l.mistakes).toEqual([`${l.at}quiz.ts:3: “twice” needs a story, and question 2 has none (questions.md:10)`, `${l.at}quiz.ts:3: “twice” names question 9; there are 3`]);
    const open = await quiz(GOOD, options("twice: [1],")); expect(open.mistakes).toEqual([expect.stringContaining("the right one is shown at once")]);
  });
  it("an option that does not exist", async () => { const l = await quiz(GOOD, options("togehter: true,")); expect(l.mistakes).toEqual([`${l.at}quiz.ts:3: there is no option “togehter”`]); });
  it("FW-4 a marked answer in a quiz with secret answers stops the build", async () => {
    const l = await quiz(GOOD, options("together: true, secret: true,"));
    expect(l.mistakes[0]).toMatch(`${l.at}questions.md:5: the right answer to question 1 is marked`); expect(l.quiz.questions.every(q => q.right === null)).toBe(true);
    await expect(build({ ...await configFor(l.name, "production", base), configFile: false, logLevel: "silent", build: { write: false } })).rejects.toThrow("questions.md:5");
  });
});
