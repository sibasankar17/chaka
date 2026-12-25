// The voices of a quiz: what has to be spoken (lines.json for the voice notebook), and the way of the finished clips into the quiz.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { clipOf, type Quiz, type QuizFile, type Voice } from "../engine/quiz";
import { MANY } from "../engine/others";
import { stageAt } from "../engine/round";
import { digits } from "../engine/text";
import { readZip } from "./zip";

/** Every line that has a clip, with its words as they are written, in the order in which a phone needs them. */
export function writtenLines(quiz: Quiz): Map<string, string> {
  const { questions, words: w, options: o } = quiz, n = questions.length, out = new Map<string, string>(), stage = questions.map((_, i) => stageAt(i + 1, n));
  const fill = (text: string, k: number) => text.replace("#", digits(k, w.digits));
  const story = (q: number) => { const s = questions[q]?.story; if (s) out.set(clipOf(q), s); }, all = (name: string, texts: readonly string[]) => texts.forEach((t, i) => out.set(name + (i + 1), t));
  story(0); all("r", w.lines.luck); story(1);
  if (o.help) all("n", w.help.nudge);
  if (o.twice.length) { out.set("keep", w.twice.lines[0]); out.set("keep2", w.twice.lines[1]); }
  for (let q = 2; q < n; q++) story(q);
  stage.forEach((s, i) => { if (s >= 0) out.set("s" + (i + 1), w.lines.stage[s]); });
  out.set("last", w.say.last); for (const [name, texts] of Object.entries(w.lines.tease)) all(name, texts);
  if (o.others) {
    for (let k = 1; k <= 10; k++) w.others.same.forEach((s, v) => out.set(`e${v + 1}n${k}`, k === 1 ? s[0] : fill(s[1], k)));
    for (const k of [...MANY].reverse()) w.others.same.forEach((s, v) => out.set(`e${v + 1}m${k}`, fill(s[2], k)));
    all("e0n", w.others.nobody);
  }
  return out;
}

/** What has to be spoken: the clips the quiz names, or every line. `spoken` in quiz.ts goes before what is written; `spelling` is only for the voice. */
export function spokenLines(quiz: Quiz, file: QuizFile): { lines: Map<string, string>; silent: string[] } {
  const written = writtenLines(quiz), { spoken = {}, spelling = {}, clips } = file.voices ?? {}, lines = new Map<string, string>(), silent: string[] = [];
  const letter = "[\\p{L}\\p{M}\\p{N}]", swaps = Object.entries(spelling).map(([word, as]) => [RegExp(`(?<!${letter})${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!${letter})`, "gu"), as] as const);
  for (const name of clips ?? new Set([...written.keys(), ...Object.keys(spoken)])) {
    const text = spoken[name] ?? written.get(name); if (!text) { silent.push(name); continue; }
    lines.set(name, swaps.reduce((t, [word, as]) => t.replace(word, () => as), text.trim()));
  }
  return { lines, silent };
}
/** Written by hand, because JSON.stringify would put names such as "10" first. */
export const toJson = (lines: ReadonlyMap<string, string>) => "{\n" + [...lines].map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n";

/** Clips that lie in public/voice of a quiz whose quiz.ts says nothing about voices. */
export function foundVoices(dir: string, quiz: Quiz): QuizFile["voices"] {
  const clipsOf = (v: Voice) => { const d = resolve(dir, "public/voice", v); return existsSync(d) ? readdirSync(d).filter(f => f.endsWith(".mp3")).map(f => f.slice(0, -4)) : []; };
  const speakers = (["f", "m"] as const).filter(v => clipsOf(v).length), found = new Set(speakers.flatMap(clipsOf)); if (!found.size) return undefined;
  const known = [...writtenLines(quiz).keys()].filter(c => found.has(c)); return { speakers, clips: [...known, ...[...found].filter(c => !known.includes(c)).sort()] };
}

/** One clip of the notebook with all its tries. `pick`: the chosen try, "none" if none was good, null if nobody has decided. */
interface Clip { text: string; takes: { seed: number; cut?: boolean }[]; pick: number | "none" | null }
export interface Brought { took: string[]; undecided: string[]; notGood: string[]; changed: string[]; missing: string[]; unknown: string[]; cut: string[] }

/** All files of what the notebook made: ZIPs (Google Drive splits a big folder into several) or folders. */
function gather(paths: readonly string[]): Map<string, () => Buffer> {
  const out = new Map<string, () => Buffer>(), take = (path: string, read: () => Buffer) => {
    const m = path.replace(/\\/g, "/").match(/(?:^|\/)((?:takes|voice)\/[fm]\/[\w.-]+\.mp3|state\.json|lines\.json)$/); if (m) out.set(m[1], read);
  };
  for (const p of paths) {
    if (!existsSync(p)) throw Error(`${p} is not there`);
    if (statSync(p).isDirectory()) for (const f of readdirSync(p, { recursive: true, encoding: "utf8" })) take(f, () => readFileSync(join(p, f)));
    else for (const [f, read] of readZip(readFileSync(p))) take(f, read);
  }
  return out;
}
const isMp3 = (b: Buffer) => b.length > 100 && (b.toString("latin1", 0, 3) === "ID3" || b[0] === 0xff && (b[1] & 0xe0) === 0xe0);

/** Brings finished clips into public/voice of the quiz. Two kinds are understood:
 *  the ZIP of the notebook's last step (voice/f/01.mp3 …, already chosen), and its working folder (state.json and takes/f/01.7.mp3 …).
 *  From the working folder only a chosen try is taken. `instead`: which try to take where nobody has decided (1 = first). */
export function bringVoices(quiz: Quiz, file: QuizFile, dir: string, paths: readonly string[], instead = 0): Brought {
  const files = gather(paths), { lines } = spokenLines(quiz, file), speakers: readonly string[] = file.voices?.speakers ?? ["f", "m"];
  const r: Brought = { took: [], undecided: [], notGood: [], changed: [], missing: [], unknown: [], cut: [] }, ready = new Map<string, Buffer>();
  const json = <T>(name: string): T | null => { const f = files.get(name); if (!f) return null; try { return JSON.parse(f().toString("utf8")) as T; } catch { throw Error(`${name} cannot be read`); } };
  const state = json<Record<string, Clip>>("state.json"), words = json<Record<string, string>>("lines.json");
  const clips = state ? Object.keys(state) : [...files.keys()].filter(f => f.startsWith("voice/")).map(f => f.slice(6, -4));
  if (!clips.length) throw Error("there are no clips in it: neither state.json with takes/, nor voice/f/ or voice/m/");
  for (const clip of clips) {
    const [who, name] = [clip.slice(0, 1), clip.slice(2)], text = lines.get(name); if (!text || !speakers.includes(who) || clip[1] !== "/") { r.unknown.push(clip); continue; }
    const s = state?.[clip], said = s ? s.text : words?.[name]; if (said !== undefined && said.trim() !== text) { r.changed.push(clip); continue; }
    let from = `voice/${clip}.mp3`;
    if (s) {
      if (s.pick === "none") { r.notGood.push(clip); continue; }
      const t = s.pick === null ? s.takes[instead - 1] : s.takes.find(t => t.seed === s.pick); if (s.pick === null) r.undecided.push(clip);
      if (!t) { if (s.pick !== null || instead) r.missing.push(clip); continue; }
      if (t.cut) r.cut.push(clip); from = `takes/${clip}.${t.seed}.mp3`;
    }
    const mp3 = files.get(from)?.(); if (!mp3 || !isMp3(mp3)) { r.missing.push(clip); continue; }
    ready.set(clip, mp3); r.took.push(clip);
  }
  // nothing is written before everything has been read
  for (const [clip, mp3] of ready) { const to = resolve(dir, "public/voice", clip + ".mp3"); mkdirSync(resolve(to, ".."), { recursive: true }); writeFileSync(to, mp3); }
  return r;
}
