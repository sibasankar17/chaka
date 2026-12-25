// Konark's own maths: the wheel of stone.
import { describe, expect, it } from "vitest";
import * as T from "../../quizzes/konark/turning";

describe("the wheel of stone", () => {
  it("PLAY-4 PACE-1 the wheel turns by the shortest way, or at least half a round on; slow to start, slow to stop", () => {
    for (const n of [3, 8, 24]) for (let q = 0; q < n; q++) for (const rot of [0, 77, -1234.5]) {
      const a = T.turnTo(rot, q, n), b = T.spinTo(rot, q, n);
      expect(T.spokeOnTop(a, n)).toBe(q); expect(Math.abs(a - rot)).toBeLessThanOrEqual(180.0001); expect(T.spokeOnTop(b, n)).toBe(q); expect(rot - b).toBeGreaterThanOrEqual(150); expect(rot - b).toBeLessThanOrEqual(510);
    }
    expect(T.stoneEase(0)).toBe(0); expect(T.stoneEase(1)).toBe(1); let was = 0;
    for (let t = 0; t <= 1; t += .01) { const v = T.stoneEase(t); expect(v).toBeGreaterThanOrEqual(was); expect(v).toBeLessThanOrEqual(1); was = v; }
    expect(T.stoneEase(.05)).toBeLessThan(.05); expect(1 - T.stoneEase(.95)).toBeLessThan(.05);
  });
});
