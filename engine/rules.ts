// The numbers and shapes the whole game rests on. Used by the phones and by the server.
export const LETTERS = "ABCD";
export type Letter = 0 | 1 | 2 | 3;
export type Answer = Letter | null;
export const FOUR: readonly Letter[] = [0, 1, 2, 3];
/** How big a quiz may be. */
export const SIZE = { least: 3, most: 40, fewest: 2, choices: 4 };

/** 1 for each question answered, 1 for each right answer, 10 each time an answer of yours is drawn;
 *  the surprise, shown only at the end: 1 for every 4 answers chosen without the game's guess. */
export const POINTS = { sun: 10, ownEvery: 4 };
export const LIMITS = { entries: 3000, spins: 12, name: 40, note: 90, groups: 100, mine: 60, top: 8 };

export const blank = (n: number) => "-".repeat(n);
export const letterOf = (c: string | undefined): Answer => { const i = c ? LETTERS.indexOf(c) : -1; return i < 0 ? null : i as Letter; };
/** Answers travel and are stored as one character each: A–D, or - for an unanswered question. */
export const pack = (answers: readonly Answer[]) => answers.map(a => a == null ? "-" : LETTERS[a]).join("");
export const unpack = (s: string): Answer[] => [...s].map(letterOf);
/** `choices`: how many answers each question has. */
export const isPacked = (s: unknown, choices: readonly number[]): s is string => typeof s === "string" && s.length === choices.length
  && choices.every((n, i) => s[i] === "-" || (letterOf(s[i]) ?? 9) < n);
export const isRunId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{16,40}$/.test(s);

export type Random = () => number;
export const pick = <T>(list: readonly T[], random: Random = Math.random): T => list[Math.floor(random() * list.length)];
