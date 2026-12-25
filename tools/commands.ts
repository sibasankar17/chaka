// The commands of a developer: npm run quiz -- new | check | dev | build | voice <name> · totp
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { build, createServer, preview } from "vite";
import { TOP, loadQuiz, type Loaded } from "./load";
import { totp } from "./totp";
import { bringVoices, spokenLines, toJson } from "./voice";

const HELP = `npm run quiz -- new <name>            a new quiz: quizzes/<name>/questions.md with an example
npm run quiz -- check <name>          finds mistakes and says where they are
npm run quiz -- dev <name>            play it; saving questions.md updates the page
npm run quiz -- build <name>          the finished page in dist/<name>/, for any web host (--show: look at it)
npm run quiz -- voice <name>          writes lines.json: every sentence that can be spoken
npm run quiz -- voice <name> <zip>    brings finished clips into the quiz (--take=1: the first try where nobody has chosen)
npm run quiz -- totp                  a new setup key for the organiser's authenticator app (ADMIN_TOTP); it is saved nowhere`;
const say = (text: string) => console.log(text), some = (list: string[], n = 12) => list.slice(0, n).join(" ") + (list.length > n ? ` and ${list.length - n} more` : "");
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

async function sound(name: string): Promise<Loaded | null> {
  const l = await loadQuiz(name); if (!l.mistakes.length) return l;
  console.error(`${l.mistakes.join("\n")}\n${many(l.mistakes.length, "mistake")}`); return null;
}
const wrong = (text: string) => { console.error(text); return 1; };

export async function run(words: readonly string[]): Promise<number> {
  const flags = words.filter(w => w.startsWith("--")), [what, name, ...paths] = words.filter(w => !w.startsWith("--")), allowed = { build: /^--show$/, voice: /^--take=[1-9]$/ }[what ?? ""];
  if (what === "totp" && words.length === 1) { say(totp()); return 0; }
  if (!what || !/^(new|check|dev|build|voice)$/.test(what)) { (what ? console.error : say)(HELP); return what ? 1 : 0; }
  const odd = flags.find(f => !allowed?.test(f)) ?? (what === "voice" ? undefined : paths[0]);
  if (!name) return wrong(`Which quiz? For example: npm run quiz -- ${what} ${what === "new" ? "capitals" : readdirSync(resolve(TOP, "quizzes"))[0] ?? "capitals"}`);
  if (odd) return wrong(`“${odd}” is not understood.\n${HELP}`);

  if (what === "new") {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) return wrong(`“${name}” cannot be the name of a quiz: small letters, digits and - only`);
    const dir = resolve(TOP, "quizzes", name), file = `quizzes/${name}/questions.md`; if (existsSync(dir)) return wrong(`quizzes/${name}/ is there already`);
    const title = name[0].toUpperCase() + name.slice(1).replace(/-/g, " "); mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, "questions.md"), readFileSync(resolve(TOP, "tools/example.md"), "utf8").replace("# My quiz", `# ${title}`));
    say(`${file} is ready, with three example questions.\nPlay it: npm run quiz -- dev ${name}`); return 0;
  }
  process.env.QUIZ = name;                                    // vite.config.ts reads it
  process.env.VITE_CONFIG_NATIVE_IGNORE_WARNING ??= "true"; // nothing a developer of a quiz can do about it
  if (what === "check") {
    const l = await sound(name); if (!l) return 1; const { questions: q } = l.quiz, stories = q.filter(x => x.story).length;
    say(`${name} is all right: ${many(q.length, "question")}, ${stories === 1 ? "1 story" : stories + " stories"}${l.quiz.voices ? `, ${l.quiz.voices.clips.length * l.quiz.voices.speakers.length} clips` : ""}`); return 0;
  }
  if (what === "dev") {
    await loadQuiz(name);                                     // a wrong name is told at once; mistakes are shown on the page
    const s = await createServer(); await s.listen(); s.printUrls(); return 0;
  }
  if (what === "build") {
    if (!await sound(name)) return 1; await build({ logLevel: "warn" }); say(`dist/${name}/ is ready. Copy the folder to any web host.`);
    if (flags.length) (await preview()).printUrls(); return 0;
  }

  const l = await loadQuiz(name), { lines, silent } = spokenLines(l.quiz, l.file);
  if (silent.length) return wrong(`quizzes/${name}/quiz.ts names clips without words: ${some(silent)}\nWrite them under voices.spoken.`);
  if (!paths.length) {
    if (flags.length) return wrong("--take belongs to finished clips; name the ZIP too"); const at = l.mistakes.filter(m => !/\.mp3 is missing$/.test(m));
    if (at.length) return wrong(at.join("\n")); writeFileSync(resolve(TOP, "lines.json"), toJson(lines)); say(`${many(lines.size, "line")} written to lines.json, for the voice notebook.`); return 0;
  }
  const take = +(flags[0]?.slice(-1) ?? 0), r = bringVoices(l.quiz, l.file, l.dir, paths.map(p => resolve(TOP, p)), take), tell = (list: string[], text: string) => { if (list.length) say(`${list.length} ${text}: ${some(list)}`); };
  say(`${many(r.took.length, "clip")} put into ${relative(TOP, resolve(l.dir, "public/voice"))}/`);
  tell(r.undecided, take ? `had no choice, so try ${take} was taken where there is one` : "left out, nobody has chosen a try yet (choose in the notebook, or add --take=1 for the first)");
  tell(r.notGood, "left out, no try was good"); tell(r.changed, "left out, the sentence has changed since"); tell(r.missing, "left out, the sound is missing or broken");
  tell(r.unknown, "left out, this quiz has no such clip"); tell(r.cut, "may be cut off at the end, listen to them");
  return r.took.length ? 0 : 1;
}
