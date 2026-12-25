import { DAY, MONTHS, PART_OF_DAY, TAGS, WEEKDAYS } from "../data/names";
import { pick } from "./rules";

/** Odia digits. */
export const od = (n: number | string) => String(n).replace(/\d/g, d => "୦୧୨୩୪୫୬୭୮୯"[+d]);
/** Puts a number, in Odia digits, where a text has #. */
export const fill = (text: string, n: number | string) => text.replace("#", od(n));

/** Names keep Odia joiners; control characters and extra spaces go. */
export const clean = (v: unknown) => typeof v === "string"
  ? v.normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim() : "";
/** Two spellings with the same key are the same name. */
export const same = (s: string) => s.toLowerCase().replace(/[\u200b-\u200d.\s]/g, "");
export const whoKey = (name: string, village: string) => same(name) + "|" + same(village);

/* ---------- the clock: always India time ---------- */
const ist = (t: number) => new Date(t + 198e5), two = (n: number) => od(String(n).padStart(2, "0"));
export const dateOd = (t: number) => { const d = ist(t); return `${od(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${od(d.getUTCFullYear())}, ${WEEKDAYS[d.getUTCDay()]}`; };
export const timeOd = (t: number) => {
  const d = ist(t), h = d.getUTCHours(), p = PART_OF_DAY;
  return `${h < 4 || h >= 19 ? p.night : h < 12 ? p.morning : h < 16 ? p.day : p.evening} ${od(h % 12 || 12)}:${two(d.getUTCMinutes())}`;
};
export const leftOd = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24;
  return (d ? od(d) + ` ${DAY} ` : "") + (d || h ? two(h) + ":" : "") + two(Math.floor(s / 60) % 60) + ":" + two(s % 60);
};

/* ---------- villages: typed in Odia or in English letters, both brought down to the same bare consonants ---------- */
const SOUND: Record<string, string> = {};
for (const x of ["kକଖ","gଗଘ","nଙଞଣନଂଁ","cଚଛ","jଜଝଯ","tଟଠତଥ","dଡଢଦଧ","pପଫ","bବଭୱଵ","mମ","rର","lଲଳ","sଶଷସ","hହ"])
  for (const c of x.slice(1)) SOUND[c] = x[0];
export const bare = (t: string) => [...t.normalize("NFD").toLowerCase().replace(/x/g, "ks").replace(/q/g, "k").replace(/z/g, "j").replace(/f/g, "p").replace(/[vw]/g, "b")]
  .map(c => SOUND[c] || (/[b-df-hj-np-t]/.test(c) ? c : /[\s,()]/.test(c) ? " " : "")).join("")
  .split(" ").filter(Boolean).map(w => w[0] + w.slice(1).replace(/h/g, "")).join(" ").replace(/([a-z])\1+/g, "$1");
/** The villages that fit what has been typed, the closest first. */
export function fitting(list: readonly string[], typed: string): readonly string[] {
  const t = typed.trim().normalize("NFC");
  if (!t || list.includes(t)) return list;
  const b = bare(t), at = (v: string) => v.startsWith(t) ? 0 : v.includes(t) ? 1 : b && bare(v).startsWith(b) ? 2 : b && bare(v).includes(" " + b) ? 3 : 9;
  return list.map(v => [at(v), v] as const).filter(x => x[0] < 9).sort((x, y) => x[0] - y[0]).map(x => x[1]);
}
/** The organiser's villages first, in that order, then others that people have typed. */
export const villageList = (own: readonly string[], near: readonly string[], used: readonly string[]) =>
  [...new Set([...own, ...near, ...used])].slice(0, Math.max(7, own.length));

/** A game tag that nobody around has yet. */
export function tagFor(taken: ReadonlySet<string>): string {
  let t = "";
  for (let i = 0; i < 40; i++) { t = TAGS.map(l => pick(l)).join(" "); if (!taken.has(t)) break; }
  return t;
}

/** The first sentence of a story. */
export const firstLine = (t: string) => (t.match(/^.*?[।!?]/) || [t])[0];
