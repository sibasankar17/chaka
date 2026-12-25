// Reads a quiz from its folder and finds its mistakes, for the build, the dev server and the commands.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runnerImport } from "vite";
import { makeQuiz, optionsOf } from "../engine/make";
import type { Quiz, QuizFile } from "../engine/quiz";
import { checkOptions, readQuestions } from "../engine/read";
import { foundVoices } from "./voice";

export const TOP = process.cwd(), QUIZZES = resolve(TOP, "quizzes");
export interface Loaded { quiz: Quiz; file: QuizFile; dir: string; mistakes: string[]; sources: string[] }

export async function loadQuiz(name: string, quizzes = QUIZZES): Promise<Loaded> {
  const dir = resolve(quizzes, name), md = resolve(dir, "questions.md"), ts = resolve(dir, "quiz.ts"), at = `quizzes/${name}/`;
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw Error(`“${name}” cannot be the name of a quiz: small letters, digits and - only`);
  if (!existsSync(md)) throw Error(`${at}questions.md is missing. A new quiz begins with: npm run quiz -- new ${name}`);
  const read = readQuestions(readFileSync(md, "utf8")), sources = [md]; let file: QuizFile = {}, code = "";
  if (existsSync(ts)) {
    code = readFileSync(ts, "utf8"); const m = await runnerImport<{ default?: QuizFile }>(ts, { root: TOP, configFile: false, logLevel: "error" });
    file = m.module.default ?? {}; sources.push(ts, ...m.dependencies.map(d => resolve(TOP, d)));
  }
  const voices = file.voices ?? foundVoices(dir, makeQuiz(name, read, file)); if (voices) file = { ...file, voices };
  const lineOf = (word: string) => code.split("\n").findIndex(l => new RegExp(`\\b${word}\\b`).test(l.replace(/\/\/.*/, ""))) + 1 || 1;
  const options = optionsOf(file), mistakes = [...read.mistakes, ...checkOptions(read, options, lineOf)].map(m => `${at}${m.file}:${m.line}: ${m.text}`);
  const known = new Set(Object.keys(optionsOf({}))); for (const k of Object.keys(file.options ?? {})) if (!known.has(k)) mistakes.push(`${at}quiz.ts:${lineOf(k)}: there is no option “${k}”`);

  // pictures and clips that are named but not there
  const missing = (path: string, where: string) => { if (!existsSync(resolve(dir, "public", path))) mistakes.push(`${at}${where}: ${at}public/${path} is missing`); };
  const here = (q: number) => read.questions[q] ? `questions.md:${read.questions[q].line}` : `quiz.ts:${lineOf("pictures")}`;
  file.pictures?.story.forEach((p, q) => missing(`art/${p}.webp`, here(q)));
  for (const p of file.pictures?.more ?? []) missing(`art/${p}.webp`, `quiz.ts:${lineOf("pictures")}`);
  for (const v of file.voices?.speakers ?? []) for (const c of file.voices!.clips) missing(`voice/${v}/${c}.mp3`, /^\d\d$/.test(c) ? here(+c - 1) : `quiz.ts:${lineOf("voices")}`);
  for (const e of file.effects ?? []) missing(`snd/${e}.mp3`, `quiz.ts:${lineOf("effects")}`);
  return { quiz: makeQuiz(name, read, file), file, dir, mistakes, sources };
}
