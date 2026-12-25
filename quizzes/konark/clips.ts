// Every spoken clip, in the order in which a phone fetches them: what is needed first comes first. And every picture.
import { clipOf } from "../../engine/quiz";
import { MANY } from "../../engine/others";

const early = "a2 01 r1 r2 r3 n1 a3 02 a4 03 a5 04 a6 05 n6 keep keep2 spin1 spin2 wait1 know1 fast1 a7 06 s6 a8 a1 07 08 n2 09 10 11 s12 half2 12 13 14 15 16 17 18 s18 19 20 21 22 23 last done 24 n3 n4 n5 spin3 cut1 skip1 skip2 skip3 skip4 skip5 skip6 back1 wait2 wait3 know2 know3 fast2 fast3";
const counts = [...Array.from({ length: 10 }, (_, i) => `n${i + 1}`), ...[...MANY].reverse().map(m => `m${m}`)];

export const CLIPS: readonly string[] = [
  ...early.split(" "), ...counts.flatMap(c => [1, 2, 3].map(v => `e${v}${c}`)), "e0n1", "e0n2", "e0n3",
];
export const PICTURES = { story: Array.from({ length: 24 }, (_, q) => "s" + clipOf(q)), more: ["road", "gate", "side", "rim", "broad", "thin", "lobby"] };
