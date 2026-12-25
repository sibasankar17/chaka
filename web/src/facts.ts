// The chosen quiz, as the game uses it. No text here: the words are the quiz's own.
import { LETTERS, letterOf, type Letter } from "../../engine/rules";
import { shapeOf } from "../../engine/quiz";
import { digits } from "../../engine/text";
import { quiz } from "./handed";

export { quiz };
export const W = quiz.words, N = quiz.questions.length, SHAPE = shapeOf(quiz), STEP = 360 / N;
/** A number in the quiz's digits. */
export const num = (n: number | string) => digits(n, W.digits);
/** Puts numbers where a text has #, one after the other. */
export const fill = (text: string, ...n: (number | string)[]) => text.replace(/#/g, () => num(n.length > 1 ? n.shift()! : n[0]));
const seen = [...W.letters];
/** An answer as people see it: 0, or "A" from the server. */
export const letter = (a: Letter | string) => seen[typeof a === "string" ? LETTERS.indexOf(a) : a];
export const COLOURS = ["var(--A)", "var(--B)", "var(--C)", "var(--D)"];
/** The right answers, if this quiz does not hide them. */
export const openKey: (Letter | null)[] | null = ON_SECRET ? null : quiz.questions.map(q => letterOf(LETTERS[q.right ?? 0]));
