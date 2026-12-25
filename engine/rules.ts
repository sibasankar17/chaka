// The numbers and shapes the whole game rests on. Used by the phones and by the server.
export const N = 24, STEP = 360 / N;
export const LETTERS = "ABCD";
export type Letter = 0 | 1 | 2 | 3;
export type Answer = Letter | null;
export const FOUR: readonly Letter[] = [0, 1, 2, 3];

/** 1 for each spoke built, 1 for each right answer, 10 each time the Sun wheel stops on your circle;
 *  the surprise, shown only at the end: 1 for every 4 spokes decided without the wheel's guess. */
export const POINTS = { sun: 10, ownEvery: 4 };
export const LIMITS = { wheels: 3000, spins: 12, name: 40, note: 90, villages: 100, mine: 60, sheet: 4095, top: 8 };

export const BLANK = "-".repeat(N);
export const letterOf = (c: string | undefined): Answer => { const i = c ? LETTERS.indexOf(c) : -1; return i < 0 ? null : i as Letter; };
/** Answers travel and are stored as 24 characters: A–D, or - for an empty spoke. */
export const pack = (answers: readonly Answer[]) => answers.map(a => a == null ? "-" : LETTERS[a]).join("");
export const unpack = (s: string): Answer[] => Array.from({ length: N }, (_, i) => letterOf(s[i]));
export const isPacked = (s: unknown): s is string => typeof s === "string" && /^[ABCD-]{24}$/.test(s);
export const isRunId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{16,40}$/.test(s);

export type Random = () => number;
export const pick = <T>(list: readonly T[], random: Random = Math.random): T => list[Math.floor(random() * list.length)];
