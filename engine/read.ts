// Reads questions.md, the one file every quiz has:
//
//   # Rivers of India
//
//   1. Which river flows through Delhi?
//   - Ganga
//   - Yamuna *
//   - Godavari
//   > It rises at a glacier in the Himalaya.
//
// The star marks the right answer; the story is optional. A line of plain text goes on with the line above it.
// <!-- notes --> are skipped. An answer that really ends in a star is written with \*.
import { SIZE } from "./rules";
import type { Options, Question } from "./quiz";

export interface Mistake { file: "questions.md" | "quiz.ts"; line: number; text: string }
export interface ReadQuestion extends Question { line: number; marks: number[]; optionLines: number[]; storyLine: number }
export interface ReadQuiz { title: string; questions: ReadQuestion[]; mistakes: Mistake[] }

export function readQuestions(source: string): ReadQuiz {
  const mistakes: Mistake[] = [], questions: ReadQuestion[] = []; let title = "", titleLine = 0, went: ((more: string) => void) | null = null;
  const wrong = (line: number, text: string) => mistakes.push({ file: "questions.md", line, text });
  // notes are blanked out, line by line, so that the numbers stay right
  const lines = source.replace(/^\ufeff/, "").replace(/<!--[\s\S]*?(-->|$)/g, m => m.replace(/[^\n]/g, "")).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = i + 1, s = raw.trim(); let m: RegExpMatchArray | null; if (!s) { went = null; return; }
    const q = questions.at(-1);
    if ((m = s.match(/^#+\s*(.*)$/))) {
      went = null; if (title || titleLine) return wrong(line, `a second title; the first is in line ${titleLine}`);
      title = m[1].trim(); titleLine = line; if (!title) wrong(line, "the title is empty");
    } else if ((m = s.match(/^(\d+)[.)]\s*(.*)$/))) {
      if (+m[1] !== questions.length + 1) wrong(line, `question ${questions.length + 1} is expected here, not ${m[1]}`);
      if (!m[2]) wrong(line, `question ${m[1]} has no text`);
      const n: ReadQuestion = { ask: m[2], options: [], right: null, story: null, line, marks: [], optionLines: [], storyLine: 0 }; questions.push(n);
      went = more => { n.ask += " " + more; };
    } else if (/^[-*+](\s|$)/.test(s)) {
      if (!q) return wrong(line, "an answer before the first question");
      if (q.story !== null) wrong(line, "an answer after the story; the story comes last");
      const star = /(^|\s)\*$/.test(s.slice(1)), text = s.slice(1).trim().replace(/(^|\s)\*$/, "").replace(/\\\*$/, "*").trim(), list = q.options as string[];
      if (star) q.marks.push(line);
      if (!text) wrong(line, "an empty answer"); else if (list.includes(text)) wrong(line, `the same answer twice: “${text}”`);
      if (star && q.right === null) q.right = list.length;
      list.push(text); q.optionLines.push(line); went = null;
    } else if ((m = s.match(/^>\s*(.*)$/))) {
      if (!q) return wrong(line, "a story before the first question");
      q.story = q.story === null ? m[1] : `${q.story} ${m[1]}`.trim(); q.storyLine ||= line; went = more => { q.story += " " + more; };
    } else if (went) (went as (more: string) => void)(s);
    else wrong(line, `not understood: “${s.slice(0, 40)}”`);
  });
  if (!title && !titleLine) wrong(1, "the title is missing; it starts with #");
  if (questions.length < SIZE.least) wrong(lines.length, `${questions.length} questions; at least ${SIZE.least} are needed`);
  if (questions.length > SIZE.most) wrong(questions[SIZE.most].line, `more than ${SIZE.most} questions`);
  for (const [i, q] of questions.entries()) {
    if (q.options.length < SIZE.fewest) wrong(q.line, `question ${i + 1} has ${q.options.length} answers; at least ${SIZE.fewest} are needed`);
    if (q.options.length > SIZE.choices) wrong(q.optionLines[SIZE.choices], `question ${i + 1} has more than ${SIZE.choices} answers`);
    if (q.story === "") wrong(q.storyLine, "an empty story");
    const twin = questions.findIndex(x => x.ask === q.ask); if (q.ask && twin < i) wrong(q.line, `the same question as in line ${questions[twin].line}`);
  }
  return { title, questions, mistakes: mistakes.sort((a, b) => a.line - b.line) };
}

/** Mistakes that depend on the options. `lineOf`: where an option stands in quiz.ts. */
export function checkOptions(read: ReadQuiz, o: Options, lineOf: (word: string) => number): Mistake[] {
  const out: Mistake[] = [], here = (word: string, text: string) => out.push({ file: "quiz.ts", line: lineOf(word), text });
  for (const [i, q] of read.questions.entries()) {
    if (o.secret) for (const line of q.marks) out.push({ file: "questions.md", line, text: `the right answer to question ${i + 1} is marked, but this quiz has secret answers: it would get into the page` });
    else if (!q.marks.length) out.push({ file: "questions.md", line: q.line, text: `question ${i + 1} has no right answer; mark it with *` });
    else if (q.marks.length > 1) out.push({ file: "questions.md", line: q.marks[1], text: `question ${i + 1} has two right answers; the first is in line ${q.marks[0]}` });
  }
  for (const k of ["secret", "sunwheel", "groups", "others"] as const) if (o[k] && !o.together) here(k, `“${k}” works only with “together”`);
  for (const n of o.twice) {
    const q = read.questions[n - 1];
    if (!q) here("twice", `“twice” names question ${n}; there are ${read.questions.length}`);
    else if (!q.story) here("twice", `“twice” needs a story, and question ${n} has none (questions.md:${q.line})`);
  }
  if (o.twice.length && !o.secret) here("twice", "“twice” lets people change an answer, but without secret answers the right one is shown at once");
  return out;
}
