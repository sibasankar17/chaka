import { describe, expect, it } from "vitest";
import * as R from "../../engine/round";
import { countOthers, mergeFirsts, othersLine } from "../../engine/others";
import { blank, isPacked, pack, unpack, type Letter } from "../../engine/rules";
import { clockIn, digits, searchBy, groupList, tagFor, clean, same, whoKey, firstLine } from "../../engine/text";
import { ENGLISH } from "../../engine/words";
import { shapeOf } from "../../engine/quiz";

/** A generator that can be repeated. */
const seeded = (s: number) => () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296; };
const shape = (n: number, twice: number[] = [], of = 4) => ({ choices: Array<number>(n).fill(of), twice: new Set(twice) });
const say = (r: R.Round, q: number, a: number, more: Partial<{ here: boolean; cut: boolean; now: number }> = {}) => { r.cur = q; return R.answer(r, q, a as Letter, { here: true, cut: false, now: 1e6, ...more }); };

describe("a wheel in the making", () => {
  it("FW-2 one spoke for every question, any number of questions", () => {
    for (const n of [3, 8, 24, 40]) { const r = R.newRound(shape(n)); expect(r.answers).toHaveLength(n); expect(R.isEmpty(r)).toBe(true); expect(pack(r.answers)).toBe(blank(n)); }
    expect(shapeOf({ questions: [{ options: ["a", "b"] }, { options: ["a", "b", "c"] }], options: { twice: [2] } })).toEqual({ choices: [2, 3], twice: new Set([1]) });
  });
  it("packs the answers and takes no letter a question does not have", () => {
    expect(unpack("A-DB")).toEqual([0, null, 3, 1]); expect(pack([0, null, 3, 1])).toBe("A-DB");
    expect(isPacked("AB", [2, 2])).toBe(true); expect(isPacked("AC", [2, 2])).toBe(false); expect(isPacked("A", [2, 2])).toBe(false); expect(isPacked("a-", [2, 2])).toBe(false); expect(isPacked(7, [2])).toBe(false);
  });
  it("PLAY-2 the next open question comes by itself, going round; another tap changes the answer", () => {
    const r = R.newRound(shape(5)); say(r, 3, 1); expect(R.nextOpen(r)).toBe(4); say(r, 4, 0); expect(R.nextOpen(r)).toBe(0);
    expect(R.correct(r, 4, 0)).toBe(false); expect(R.correct(r, 4, 2)).toBe(true); expect(r.answers[4]).toBe(2); expect(r.last.at(-1)).toEqual({ q: 4, a: 2 });
    for (const q of [0, 1, 2]) say(r, q, q); expect(R.nextOpen(r)).toBe(-1);
  });
  it("LOB-6 a started wheel continues at the same question, or at the next open one", () => {
    const r = R.newRound(shape(5)); say(r, 2, 1); expect(R.resumeAt(r, 1)).toBe(1); expect(R.resumeAt(r, 2)).toBe(3);
  });
  it("PLAY-4 a tap on the middle brings a random open question, never the one on show", () => {
    const r = R.newRound(shape(6)), rnd = seeded(1); say(r, 0, 1); say(r, 1, 2); r.cur = 2;
    const seen = new Set(Array.from({ length: 200 }, () => R.luckyQuestion(r, rnd))); expect([...seen].sort()).toEqual([3, 4, 5]);
    for (const q of [3, 4, 5]) say(r, q, q % 4); r.cur = 2; expect(R.luckyQuestion(r)).toBe(-1);          // the last open one
    say(r, 2, 0); expect(new Set(Array.from({ length: 200 }, () => R.luckyQuestion(r, rnd))).has(2)).toBe(false);
  });
  it("PLAY-4 PACE-1 the wheel turns by the shortest way, or at least half a round on; slow to start, slow to stop", () => {
    for (const n of [3, 8, 24]) for (let q = 0; q < n; q++) for (const rot of [0, 77, -1234.5]) {
      const a = R.turnTo(rot, q, n), b = R.spinTo(rot, q, n);
      expect(R.spokeOnTop(a, n)).toBe(q); expect(Math.abs(a - rot)).toBeLessThanOrEqual(180.0001); expect(R.spokeOnTop(b, n)).toBe(q); expect(rot - b).toBeGreaterThanOrEqual(150); expect(rot - b).toBeLessThanOrEqual(510);
    }
    expect(R.stoneEase(0)).toBe(0); expect(R.stoneEase(1)).toBe(1); let was = 0;
    for (let t = 0; t <= 1; t += .01) { const v = R.stoneEase(t); expect(v).toBeGreaterThanOrEqual(was); expect(v).toBeLessThanOrEqual(1); was = v; }
    expect(R.stoneEase(.05)).toBeLessThan(.05); expect(1 - R.stoneEase(.95)).toBeLessThan(.05);
  });
  it("PLAY-5 the same letter a third time is taken at once, with one line", () => {
    const r = R.newRound(shape(24)); expect(say(r, 0, 1).thrice).toBe(false); expect(say(r, 1, 1).thrice).toBe(false);
    const o = say(r, 2, 1); expect(o.thrice).toBe(true); expect(o.fresh).toBe(true); expect(r.answers[2]).toBe(1); expect(say(r, 3, 1).thrice).toBe(false);   // once, not at the fourth
  });
  it("PLAY-6 praise at a quarter, a half and three quarters", () => {
    const at = (n: number) => Array.from({ length: n + 1 }, (_, d) => R.stageAt(d, n)).flatMap((s, d) => s < 0 ? [] : [[d, s]]);
    expect(at(24)).toEqual([[6, 0], [12, 1], [18, 2]]); expect(at(8)).toEqual([[2, 0], [4, 1], [6, 2]]); expect(at(3).every(([d]) => d < 3)).toBe(true);
    const r = R.newRound(shape(8)); say(r, 0, 0); expect(say(r, 1, 1)).toMatchObject({ stage: 0, plain: false, mood: null }); expect(say(r, 1, 2).stage).toBe(-1);   // changing an answer is no progress
  });
  it("PLAY-7 every skipped question gets a line, never the same one twice running", () => {
    for (const turn of [0, 1, 2, 3]) { const r = R.newRound(shape(24)); let was: unknown; for (let i = 0; i < 30; i++) { const line = R.skipped(r, turn); expect(line).not.toBe(was); expect(line === "fast" || line >= 0 && line < 6).toBe(true); was = line; } }
    const r = R.newRound(shape(24)); const out: unknown[] = []; for (let i = 0; i < 8; i++) { R.tapped(r, 1000 + i * 100); out.push(R.skipped(r, 0)); } expect(out).toContain("fast");
    R.tapped(r, 99999); expect(r.taps).toHaveLength(1);
  });
  it("PLAY-8 the wheel invites every 4 to 6 answers, and not near the end", () => {
    const r = R.newRound(shape(24), seeded(3)); expect([3, 4]).toContain(r.inviteAt); say(r, 0, 0); say(r, 1, 1);
    for (let i = 0; i < 100; i++) { R.planInvite(r); expect(r.inviteAt - 2).toBeGreaterThanOrEqual(4); expect(r.inviteAt - 2).toBeLessThanOrEqual(6); }
    r.inviteAt = 5; expect(R.mayInvite(r, 4)).toBe(false); expect(R.mayInvite(r, 5)).toBe(true); expect(R.mayInvite(r, 21)).toBe(false);
  });
  it("answers in a hurry, and in the middle of a story, get a friendly word", () => {
    const r = R.newRound(shape(24)); expect(say(r, 0, 0, { cut: true }).mood).toBe("know"); r.rush = 0;
    r.readyAt.fill(1e6); const moods = [1, 2, 3].map(q => say(r, q, q % 4, { now: 1e6 + 500 }).mood); expect(moods).toEqual([null, null, "fast"]); expect(r.rush).toBe(0);
    expect(say(r, 9, 1, { here: false })).toMatchObject({ plain: false, mood: null });
  });
});

describe("second chance", () => {
  it("TWICE-1 the story comes after the first answer, and only on these questions", () => {
    const r = R.newRound(shape(24, [6, 13])); expect(R.held(r, 6)).toBe(true); expect(R.held(r, 5)).toBe(false);
    const o = say(r, 6, 1); expect(o).toMatchObject({ twice: true, plain: false, thrice: false }); expect(Object.keys(o)).not.toContain("right"); expect(R.held(r, 6)).toBe(false);
    r.kept[6] = true; expect(say(r, 6, 2).twice).toBe(false);
  });
  it("TWICE-2 while it is weighed, an answer is a decision", () => { const r = R.newRound(shape(24, [6])); say(r, 6, 1); r.weigh = 6; expect(say(r, 6, 3).weighing).toBe(true); expect(say(r, 7, 3).weighing).toBe(false); });
  it("TWICE-3 on the last open question it behaves like any other", () => { const r = R.newRound(shape(4, [3])); for (const q of [0, 1, 2]) say(r, q, q); expect(R.held(r, 3)).toBe(false); expect(say(r, 3, 1).twice).toBe(false); });
});

describe("help", () => {
  it("HELP-1 the guess comes after 40 seconds", () => { expect(R.HELP_AFTER).toBe(40); });
  it("HELP-2 chance only, never a third same letter in a row, and only a letter the question has; taking it is noted", () => {
    const r = R.newRound(shape(24)), rnd = seeded(7), all = () => new Set(Array.from({ length: 300 }, () => R.guessLetter(r, rnd)));
    expect([...all()].sort()).toEqual([0, 1, 2, 3]); say(r, 0, 2); say(r, 1, 2); r.cur = 2; expect([...all()].sort()).toEqual([0, 1, 3]);
    const two = R.newRound({ choices: [2, 2, 2, 2], twice: new Set() }); expect(Array.from({ length: 100 }, () => R.guessLetter(two, rnd)).every(a => a < 2)).toBe(true);
    r.guess[2] = 1; say(r, 2, 1); expect(r.helped[2]).toBe(true); R.correct(r, 2, 0); expect(r.helped[2]).toBe(false);
  });
});

describe("how many others chose the same", () => {
  const stats = countOthers(["A---", "A---", "B---", "-C--"], 4);
  it("SRV-3 a first answer is counted once and never replaced", () => { expect(mergeFirsts("A-B-", "CD-A")).toBe("ADBA"); expect(stats.c).toEqual([[2, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]]); });
  it("PLAY-9 three wordings by turns, the state before the player's own answer", () => {
    expect([0, 1, 2, 3].map(t => othersLine(stats, "----", 0, 0, t)!.clip)).toEqual(["e1n2", "e2n2", "e3n2", "e1n2"]);
    expect(othersLine(stats, "A---", 0, 0, 0)).toMatchObject({ n: 1, clip: "e1n1" });           // one of the two is the player
    expect(othersLine(stats, "----", 0, 3, 1)).toMatchObject({ n: 0, clip: "e0n2" }); expect(othersLine(stats, "----", 2, 0, 0)).toBeNull(); expect(othersLine(null, "----", 0, 0, 0)).toBeNull();
    const many = (n: number) => othersLine(countOthers(Array(n).fill("A"), 1), "-", 0, 0, 0)!; expect(many(10)).toMatchObject({ n: 10, more: false }); expect(many(11)).toMatchObject({ n: 10, more: true, clip: "e1m10" }); expect(many(300)).toMatchObject({ n: 100, clip: "e1m100" });
  });
  it("KEY-4 it is told how many chose an answer, never how many were right", () => { expect(Object.keys(stats)).toEqual(["c"]); });
});

describe("names, numbers and dates", () => {
  const c = ENGLISH.event.calendar;
  it("JOIN-2 case, spaces, dots and invisible joiners do not count", () => { expect(whoKey("A. B\u200d Roy", "Puri ")).toBe(whoKey("a b roy", "PURI")); expect(whoKey("a", "b")).not.toBe(whoKey("b", "a")); expect(clean("  a\u0007 \n b\u202e ")).toBe("a b"); expect(clean(5)).toBe(""); expect(same(".  ")).toBe(""); });
  it("digits of any script", () => { expect(digits("12:05", "\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f")).toBe("\u0967\u0968:\u0966\u096b"); });
  it("GATE-2 the clock is the same for everybody", () => {
    const t = Date.UTC(2030, 0, 5, 22, 7), k = clockIn(c, ENGLISH.digits, 330); expect(k.date(t)).toBe("6 January 2030, Sunday"); expect(k.time(t)).toBe("at night 3:37");
    expect(clockIn(c, ENGLISH.digits, 0).time(Date.UTC(2030, 0, 5, 12))).toBe("in the afternoon 12:00"); expect(k.left(59_001)).toBe("01:00"); expect(k.left(3_600_000)).toBe("01:00:00"); expect(k.left(90_061_000)).toBe("1 days 01:01:01"); expect(k.left(-5)).toBe("00:00");
  });
  it("LOB-1 no tag twice among people nearby", () => {
    const tags = [["a", "b"], ["x", "y"]], taken = new Set(["a x", "a y", "b x"]); for (let i = 0; i < 20; i++) expect(tagFor(tags, taken, seeded(i))).toBe("b y"); expect(tagFor([], taken)).toBe("");
  });
  it("LOB-2 the organiser's order; typing narrows, in the own script or in English letters", () => {
    const s = searchBy(["k\u0915\u0916", "g\u0917\u0918", "n\u0928\u0923", "p\u092a\u092b", "r\u0930", "m\u092e", "t\u091f\u0924"]), all = ["\u0928\u0917\u0930", "\u0930\u093e\u092e\u092a\u0941\u0930", "\u0915\u0928\u0915\u092a\u0941\u0930", "\u092e\u0923\u093f"];
    expect(s.fitting(all, "")).toBe(all); expect(s.fitting(all, all[1])).toBe(all); expect(s.fitting(all, "\u0930\u093e")).toEqual([all[1]]); expect(s.fitting(all, "rampur")).toEqual([all[1]]); expect(s.fitting(all, "nagar")).toEqual([all[0]]); expect(s.fitting(all, "xyz")).toEqual([]);
    expect(groupList(["b", "a"], ["c", "a"], ["d"])).toEqual(["b", "a", "c", "d"]); expect(groupList(["a"], ["b", "c", "d", "e", "f", "g", "h", "i"], [])).toHaveLength(7);
  });
  it("the first sentence of a story", () => { expect(firstLine("One is 1.5 long. Two.")).toBe("One is 1.5 long."); expect(firstLine("\u0915\u0964 \u0916\u0964")).toBe("\u0915\u0964"); expect(firstLine("no end")).toBe("no end"); });
});
