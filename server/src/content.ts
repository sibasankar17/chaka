// What the server needs to know of a quiz.
import { keyOf, makeQuiz } from "../../engine/make";
import { readQuestions } from "../../engine/read";
import { shapeOf, type QuizFile } from "../../engine/quiz";

export interface ServerQuiz { choices: readonly number[]; groups: boolean; draw: boolean; others: boolean; places: readonly string[]; key: string | null }
export function serverQuiz(questions: string, file: QuizFile): ServerQuiz {
  const quiz = makeQuiz("", readQuestions(questions), file), { groups, draw, others } = quiz.options;
  return { choices: shapeOf(quiz).choices, groups, draw, others, places: quiz.event.groups, key: keyOf(quiz) };
}
