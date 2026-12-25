// The chosen quiz, handed over by the page's first script (virtual:quiz) before anything else runs.
import type { Quiz } from "../../engine/quiz";
export let quiz: Quiz;
export const give = (q: Quiz) => { quiz = q; };
