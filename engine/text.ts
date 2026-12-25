// Names, numbers, dates and searching, for any language: the quiz brings its own digits, words and letters.
import { pick, type Random } from "./rules";
import type { Calendar } from "./words";

/** A number in the quiz's own digits. */
export const digits = (n: number | string, set: string) => { const d = [...set]; return String(n).replace(/\d/g, c => d[+c]); };

/** Names keep the joiners of their script; control characters and extra spaces go. */
export const clean = (v: unknown) => typeof v === "string"
  ? v.normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "";
/** Two spellings with the same key are the same name. */
export const same = (s: string) => s.toLowerCase().replace(/[\u200b-\u200d.\s]/g, "");
export const whoKey = (name: string, village: string) => same(name) + "|" + same(village);

/* ---------- the clock: the same for everybody, whatever a phone's own clock says ---------- */
export function clockIn(c: Calendar, set: string, zone: number | null) {
  const od = (n: number | string) => digits(n, set), two = (n: number) => od(String(n).padStart(2, "0"));
  const there = (t: number) => new Date(t + (zone ?? -new Date(t).getTimezoneOffset()) * 60000);
  return {
    date: (t: number) => { const d = there(t); return `${od(d.getUTCDate())} ${c.months[d.getUTCMonth()]} ${od(d.getUTCFullYear())}, ${c.weekdays[d.getUTCDay()]}`; },
    time: (t: number) => {
      const d = there(t), h = d.getUTCHours(), p = c.parts;
      return `${h < 4 || h >= 19 ? p.night : h < 12 ? p.morning : h < 16 ? p.day : p.evening} ${od(h % 12 || 12)}:${two(d.getUTCMinutes())}`;
    },
    left: (ms: number) => {
      const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24;
      return (d ? od(d) + ` ${c.day} ` : "") + (d || h ? two(h) + ":" : "") + two(Math.floor(s / 60) % 60) + ":" + two(s % 60);
    },
  };
}

/* ---------- finding a place, typed in its own script or in English letters: both are brought down to the same bare consonants ---------- */
export function searchBy(alike: readonly string[]) {
  const sound = new Map<string, string>(); for (const x of alike) { const [plain, ...rest] = x; for (const c of rest) sound.set(c, plain); }
  const bare = (t: string) => [...t.normalize("NFD").toLowerCase().replace(/x/g, "ks").replace(/q/g, "k").replace(/z/g, "j").replace(/f/g, "p").replace(/[vw]/g, "b")]
    .map(c => sound.get(c) || (/[b-df-hj-np-t]/.test(c) ? c : /[\s,()]/.test(c) ? " " : "")).join("")
    .split(" ").filter(Boolean).map(w => w[0] + w.slice(1).replace(/h/g, "")).join(" ").replace(/([a-z])\1+/g, "$1");
  /** The names that fit what has been typed, the closest first. */
  const fitting = (list: readonly string[], typed: string): readonly string[] => {
    const t = typed.trim().normalize("NFC");
    if (!t || list.includes(t)) return list;
    const b = bare(t), at = (v: string) => v.startsWith(t) ? 0 : v.includes(t) ? 1 : b && bare(v).startsWith(b) ? 2 : b && bare(v).includes(" " + b) ? 3 : 9;
    return list.map(v => [at(v), v] as const).filter(x => x[0] < 9).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  };
  return { bare, fitting };
}
/** The organiser's list first, in that order, then others that people have typed. */
export const groupList = (own: readonly string[], near: readonly string[], used: readonly string[]) =>
  [...new Set([...own, ...near, ...used])].slice(0, Math.max(7, own.length));

/** A game tag that nobody around has yet: one word of each list. */
export function tagFor(tags: readonly (readonly string[])[], taken: ReadonlySet<string>, random: Random = Math.random): string {
  let t = ""; if (!tags.length) return t;
  for (let i = 0; i < 40; i++) { t = tags.map(l => pick(l, random)).join(" "); if (!taken.has(t)) break; }
  return t;
}

/** The first sentence of a story. \u0964 is the full stop of the Indian scripts. */
export const firstLine = (t: string) => (t.match(/^.*?[\u0964.!?](?=\s|$)/) || [t])[0];
