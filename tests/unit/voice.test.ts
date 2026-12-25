import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { loadQuiz } from "../../tools/load";
import { bringVoices, spokenLines, toJson } from "../../tools/voice";

const MD = "# T\n\n1. A?\n- x *\n- y\n> Story one.\n\n2. B?\n- x *\n- y\n\n3. C?\n- x *\n- y\n> Story three.\n", base = mkdtempSync(join(tmpdir(), "voices-")); let count = 0;
async function quiz(ts = "") {
  const name = "v" + ++count, dir = join(base, name); mkdirSync(dir); writeFileSync(join(dir, "questions.md"), MD); if (ts) writeFileSync(join(dir, "quiz.ts"), ts); return loadQuiz(name, base);
}
const TWO = `export default { voices: { speakers: ["f", "m"], clips: ["01", "03", "a1"], spoken: { a1: "Well done!" } } };`;
const mp3 = (n: number) => Buffer.concat([Buffer.from([0xff, 0xf3, n]), Buffer.alloc(200, n)]);
/** A small ZIP: every second file is packed. */
function zip(files: Record<string, Buffer | string>) {
  const parts: Buffer[] = [], list: Buffer[] = []; let at = 0;
  Object.entries(files).forEach(([path, data], i) => {
    const raw = Buffer.from(data as string), packed = i % 2 ? deflateRawSync(raw) : raw, name = Buffer.from(path), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(i % 2 ? 8 : 0, 8); h.writeUInt32LE(packed.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(i % 2 ? 8 : 0, 10); c.writeUInt32LE(packed.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, name, packed); list.push(c, name); at += 30 + name.length + packed.length;
  });
  const dir = Buffer.concat(list), end = Buffer.alloc(22), n = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  const path = join(base, `z${++count}.zip`); writeFileSync(path, Buffer.concat([...parts, dir, end])); return path;
}
/** The notebook's working folder, as Google Drive packs it. */
const folder = (clips: Record<string, { text: string; pick: number | "none" | null; seeds?: number[]; cut?: boolean }>, without = "") => zip({
  "q/state.json": JSON.stringify(Object.fromEntries(Object.entries(clips).map(([k, { text, pick, seeds = [7, 8], cut = false }]) => [k, { key: "k", text, voice: "V", pick, takes: seeds.map(seed => ({ seed, secs: 1, style: "calm", cut })) }]))),
  ...Object.fromEntries(Object.entries(clips).flatMap(([k, { seeds = [7, 8] }]) => seeds.map(s => [`q/takes/${k}.${s}.mp3`, mp3(s)] as const)).filter(([f]) => f !== without)),
});
const inQuiz = (dir: string, clip: string) => readFileSync(join(dir, "public/voice", clip + ".mp3"));

describe("what has to be spoken", () => {
  it("Konark: every clip has its words, in the order of fetching, without digits or places for numbers", async () => {
    const l = await loadQuiz("konark"), { lines, silent } = spokenLines(l.quiz, l.file);
    expect(silent).toEqual([]); expect([...lines.keys()]).toEqual([...l.quiz.voices!.clips]); expect(lines.size).toBe(123);
    expect([...lines.values()].filter(t => /[\d#୦-୯]/.test(t))).toEqual([]); expect(lines.get("01")).toBe(l.quiz.questions[0].story);
  });
  it("what is only spoken never gets into the page", async () => { const l = await loadQuiz("konark"); expect(JSON.stringify(l.quiz)).not.toContain(l.file.voices!.spoken!.a5); });
  it("a quiz without quiz.ts: its stories and the framework's own lines", async () => {
    const l = await quiz(), { lines } = spokenLines(l.quiz, l.file); expect([...lines.keys()].slice(0, 5)).toEqual(["01", "r1", "r2", "r3", "03"]);
    expect(lines.get("03")).toBe("Story three."); expect(lines.has("02")).toBe(false); expect(lines.has("n1")).toBe(false); expect(lines.has("e1n1")).toBe(false);
  });
  it("names such as 10 keep their place in lines.json", () => { const s = toJson(new Map([["a2", "x"], ["10", "“y”"], ["01", "z"]])); expect([...s.matchAll(/^ "(\w+)"/gm)].map(m => m[1])).toEqual(["a2", "10", "01"]); expect(JSON.parse(s)).toEqual({ a2: "x", 10: "“y”", "01": "z" }); });
  it("another spelling is for whole words only", async () => {
    const l = await quiz(`export default { voices: { speakers: ["f"], clips: ["01"], spelling: { one: "wan", Sto: "no" } } };`); expect(spokenLines(l.quiz, l.file).lines.get("01")).toBe("Story wan.");
  });
  it("a clip without words is named", async () => { const l = await quiz(`export default { voices: { speakers: ["f"], clips: ["01", "02", "zz"] } };`); expect(spokenLines(l.quiz, l.file).silent).toEqual(["02", "zz"]); });
});

describe("bringing finished clips in", () => {
  const good = { "f/01": { text: "Story one.", pick: 8 }, "m/01": { text: "Story one.", pick: null }, "f/03": { text: "Story three.", pick: "none" as const }, "m/03": { text: "An older story.", pick: 7 }, "f/a1": { text: "Well done!", pick: 7, cut: true }, "f/b9": { text: "?", pick: 7 } };
  it("the notebook's working folder: only what somebody has chosen", async () => {
    const l = await quiz(TWO), r = bringVoices(l.quiz, l.file, l.dir, [folder(good)]);
    expect(r).toEqual({ took: ["f/01", "f/a1"], undecided: ["m/01"], notGood: ["f/03"], changed: ["m/03"], unknown: ["f/b9"], missing: [], cut: ["f/a1"] });
    expect(inQuiz(l.dir, "f/01")).toEqual(mp3(8)); expect(readdirSync(join(l.dir, "public/voice"))).toEqual(["f"]);
  });
  it("where nobody has chosen, a try can be named; one that was refused is never taken", async () => {
    const l = await quiz(TWO), r = bringVoices(l.quiz, l.file, l.dir, [folder(good)], 2); expect(r.took).toEqual(["f/01", "m/01", "f/a1"]); expect(r.undecided).toEqual(["m/01"]); expect(inQuiz(l.dir, "m/01")).toEqual(mp3(8));
    expect(bringVoices(l.quiz, l.file, l.dir, [folder(good)], 3).missing).toEqual(["m/01"]);
  });
  it("the ZIP of the notebook's last step, and a folder with its contents", async () => {
    const l = await quiz(TWO), files = { "lines.json": JSON.stringify({ "01": "Story one.", "03": "An older story." }), "voice/f/01.mp3": mp3(1), "voice/f/03.mp3": mp3(3), "voice/m/01.mp3": Buffer.from("not a sound") };
    const r = bringVoices(l.quiz, l.file, l.dir, [zip(files)]); expect([r.took, r.changed, r.missing]).toEqual([["f/01"], ["f/03"], ["m/01"]]);
    const d = join(base, "open"); mkdirSync(join(d, "voice/m"), { recursive: true }); writeFileSync(join(d, "voice/m/a1.mp3"), mp3(5)); expect(bringVoices(l.quiz, l.file, l.dir, [d]).took).toEqual(["m/a1"]);
  });
  it("a folder that came in several ZIPs", async () => {
    const l = await quiz(TWO), one = folder({ "f/01": { text: "Story one.", pick: 7 } }, "q/takes/f/01.7.mp3"), two = zip({ "q/takes/f/01.7.mp3": mp3(7) });
    expect(bringVoices(l.quiz, l.file, l.dir, [one]).missing).toEqual(["f/01"]); expect(bringVoices(l.quiz, l.file, l.dir, [one, two]).took).toEqual(["f/01"]);
  });
  it("clips that lie in the folder are found without quiz.ts, and a gap is a mistake", async () => {
    const l = await quiz(); bringVoices(l.quiz, l.file, l.dir, [zip({ "voice/f/03.mp3": mp3(1), "voice/f/01.mp3": mp3(1), "voice/m/01.mp3": mp3(2) })]);
    const again = await loadQuiz(l.quiz.name, base); expect(again.quiz.voices).toEqual({ speakers: ["f", "m"], clips: ["01", "03"] }); expect(again.mistakes).toEqual([`quizzes/${l.quiz.name}/questions.md:12: quizzes/${l.quiz.name}/public/voice/m/03.mp3 is missing`]);
  });
  it("something that is no ZIP, half a ZIP, or has no clips, is refused", async () => {
    const l = await quiz(TWO), no = join(base, "no.zip"); writeFileSync(no, "hello"); expect(() => bringVoices(l.quiz, l.file, l.dir, [no])).toThrow("cannot be read");
    const whole = readFileSync(folder(good)); writeFileSync(no, whole.subarray(0, whole.length - 60)); expect(() => bringVoices(l.quiz, l.file, l.dir, [no])).toThrow("cannot be read");
    expect(() => bringVoices(l.quiz, l.file, l.dir, [zip({ "a.txt": "x" })])).toThrow("no clips"); expect(() => bringVoices(l.quiz, l.file, l.dir, [join(base, "nowhere")])).toThrow("not there");
  });
});
