// Puts a quiz together: what questions.md and quiz.ts say, and the default for everything else.
import { ENGLISH, type Words } from "./words";
import { NO_OPTIONS, type Options, type Quiz, type QuizFile } from "./quiz";
import type { ReadQuiz } from "./read";

const isGroup = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function over(base: unknown, more: unknown): unknown {
  if (more === undefined) return base; if (!isGroup(base) || !isGroup(more)) return more;
  return Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(more)])].map(k => [k, over(base[k], more[k])]));
}
const TERMS = { one: "entry", many: "entries", draw: "the draw" };
export const optionsOf = (file: QuizFile): Options => ({ ...NO_OPTIONS, ...file.options });

export function makeQuiz(name: string, read: ReadQuiz, file: QuizFile = {}): Quiz {
  const options = optionsOf(file), w = over(ENGLISH, file.words) as Words, page = file.page ?? {};
  // the words of an option that is off are left out
  const has: Record<string, boolean> = { start: !options.together, review: true, help: options.help, twice: options.twice.length > 0, others: options.others, event: options.together, sun: options.draw };
  const words = Object.fromEntries(Object.entries(w).filter(([k]) => has[k] !== false)) as unknown as Words;
  const e = file.event ?? {};
  return {
    name, title: read.title, header: file.header ?? [read.title, ""], storage: file.storage ?? name + "-", options, words,
    questions: read.questions.map(({ ask, options: o, right, story }) => ({ ask, options: o, right: options.secret ? null : right, story })),
    page: { lang: "en", colour: "#24303a", icon: null, preload: [], ...page },
    voices: file.voices ? { speakers: file.voices.speakers, clips: file.voices.clips } : null, pictures: file.pictures ?? null, effects: file.effects ?? [],
    event: options.together ? { groups: e.groups ?? [], tags: e.tags ?? [], sounds: e.sounds ?? [], zone: e.zone ?? null, terms: e.terms ?? TERMS, sample: e.sample ?? { people: ["Ann", "Ben", "Cara", "Dev", "Ela", "Finn", "Gita", "Hugo", "Iris", "Jon"], groups: ["North", "South", "East"] } }
      : { groups: [], tags: [], sounds: [], zone: null, terms: TERMS, sample: { people: [], groups: [] } },
  };
}
/** The right answers of a quiz that does not hide them. */
export const keyOf = (q: Quiz): string | null => q.options.secret ? null : q.questions.map(x => "ABCD"[x.right ?? 0]).join("");
