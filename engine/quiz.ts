// What a quiz is. The framework never imports one: the chosen quiz is handed over at the start.
import type { Words } from "./words";

export interface Question {
  ask: string; options: readonly string[];
  /** The marked answer (0 = first). Null in a quiz with secret answers: then only the server knows it. */
  right: number | null;
  story: string | null;
}
export interface Options {
  /** Everybody plays the same event; needs the server. */
  together: boolean;
  /** Only the server knows the right answers; they are shown after the reveal. */
  secret: boolean;
  draw: boolean;
  /** Villages, village cup, twins. */
  groups: boolean;
  /** How many others chose the same. */
  others: boolean;
  /** The game's guess after a while, and reminders. */
  help: boolean;
  /** Second chance: numbers of the questions (1 = first) where the story comes after the answer, and the answer may be changed. */
  twice: readonly number[];
}
export const NO_OPTIONS: Options = { together: false, secret: false, draw: false, groups: false, others: false, help: false, twice: [] };

export type Voice = "f" | "m";
export interface Page { lang: string; colour: string; icon: string | null; preload: readonly string[] }
export interface Voices {
  speakers: readonly Voice[];
  /** Every clip in the order in which a phone fetches them: what is needed first comes first. */
  clips: readonly string[];
}
/** Pictures in public/art, without ".webp". `story`: name of the picture of question 0, 1, … */
export interface Pictures { story: readonly string[]; more: readonly string[] }
export interface EventFacts {
  /** The groups offered until the organiser saves a list. */
  groups: readonly string[];
  /** A game tag is one word of each list. */
  tags: readonly (readonly string[])[];
  /** Letters that sound alike: the first is the plain letter for all the others ("äæ": æ is read as ä). */
  sounds: readonly string[];
  /** Minutes ahead of UTC, for everybody; null: the phone's own time. */
  zone: number | null;
  sample: { people: readonly string[]; groups: readonly string[] };
  /** What the organiser's page (in English) calls a finished set of answers, one and many, and the draw. */
  terms: { one: string; many: string; draw: string };
}

/** Everything that is handed over. */
export interface Quiz {
  name: string; title: string; header: readonly [string, string]; storage: string;
  questions: readonly Question[]; options: Options; words: Words; page: Page;
  voices: Voices | null; pictures: Pictures | null; effects: readonly string[]; event: EventFacts;
}

export type Part<T> = T extends string ? string : T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: Part<T[K]> } : T;
/** What quiz.ts may say; everything has a default. */
export interface QuizFile {
  options?: Partial<Options>;
  /** Big and small line at the top. Default: the title. */
  header?: readonly [string, string];
  /** Beginning of every name in the phone's storage. Default: the folder's name and "-". */
  storage?: string;
  words?: Part<Words>; page?: Partial<Page>;
  voices?: Voices & {
    /** What is said where it differs from what is written, by clip. */
    spoken?: Readonly<Record<string, string>>;
    /** Words that the voice model has to be told in another spelling. Never shown. */
    spelling?: Readonly<Record<string, string>>;
  };
  pictures?: Pictures; effects?: readonly string[]; event?: Partial<EventFacts>;
}

/** What the rules need to know of a quiz: how many answers each question has, and which give a second chance (0 = first question). */
export interface Shape { choices: readonly number[]; twice: ReadonlySet<number> }
export const shapeOf = (q: { questions: readonly { options: readonly string[] }[]; options: { twice: readonly number[] } }): Shape =>
  ({ choices: q.questions.map(x => x.options.length), twice: new Set(q.options.twice.map(n => n - 1)) });
/** File name of a question's story: 0 is "01". */
export const clipOf = (q: number) => String(q + 1).padStart(2, "0");
