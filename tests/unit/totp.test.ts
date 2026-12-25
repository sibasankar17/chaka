// The codes of the organiser's authenticator app: RFC 6238, appendix B (SHA-1; there with eight digits, the last six are ours).
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { codeAt, secretOf, stepAt, stepOf } from "../../server/src/totp";
import { address, newSecret, qr } from "../../tools/totp";

const KEY = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", secret = secretOf(KEY)!;             // "12345678901234567890"
describe("one-time codes: ORG-1", () => {
  it("are those of RFC 6238", async () => {
    expect(new TextDecoder().decode(secret)).toBe("12345678901234567890");
    for (const [s, code] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]] as const) expect(await codeAt(secret, stepAt(s * 1000))).toBe(code.slice(-6));
  });
  it("count one step before and after, once, and never an older one again", async () => {
    const now = 1234567890000, at = stepAt(now), code = (d: number) => codeAt(secret, at + d);
    for (const d of [-1, 0, 1]) expect(await stepOf(secret, await code(d), now, 0)).toBe(at + d); for (const d of [-2, 2]) expect(await stepOf(secret, await code(d), now, 0)).toBe(0);
    expect(await stepOf(secret, await code(0), now, at)).toBe(0); expect(await stepOf(secret, await code(-1), now, at)).toBe(0); expect(await stepOf(secret, await code(1), now, at)).toBe(at + 1);
    for (const x of ["", "12345", (await code(0)) + "0", " " + await code(0), "abcdef"]) expect(await stepOf(secret, x, now, 0)).toBe(0);
  });
  it("need a proper secret of 160 bits or more", () => {
    expect(secretOf("gezd gnbv gy3t qojq-gezd gnbv gy3t qojq")).toEqual(secret); for (const x of ["", "A".repeat(31), KEY + "A", KEY.replace("G", "1"), "12345678", KEY.slice(0, 16)]) expect(secretOf(x)).toBeNull();
    const made = newSecret(); expect(secretOf(made)).toHaveLength(20); expect(newSecret()).not.toBe(made);
  });
  it("and the QR code is drawn as the encoder of the printed sheet drew it", () => {
    const print = (m: boolean[][]) => createHash("sha256").update(m.map(r => r.map(Number).join("")).join("\n")).digest("hex");
    expect(print(qr("https://example.org/quiz/#sheet=0123456789abcdef"))).toBe("6725d92cf61e66809e6c84b8af1b25d0d917bf7198d1e5814b6318b8fc8d22ad");      // size 3; the address of a key needs size 4
    expect(qr(address(KEY))).toHaveLength(33);
  });
});
