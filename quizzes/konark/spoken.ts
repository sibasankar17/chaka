// What is only spoken, or spoken in other words than it is written, by the name of the clip. For the voice only: it is never shown and never in the page.
// Everything else that is spoken stands in questions.md (the stories, 01 to 24) and words.ts. Numbers are written as words, so that the voice reads them well.
import { WORDS } from "./words";

const NUMBERS: Record<number, string> = {
  2: "ଦୁଇ", 3: "ତିନି", 4: "ଚାରି", 5: "ପାଞ୍ଚ", 6: "ଛଅ", 7: "ସାତ", 8: "ଆଠ", 9: "ନଅ", 10: "ଦଶ", 15: "ପନ୍ଦର", 20: "କୋଡ଼ିଏ", 30: "ତିରିଶ", 40: "ଚାଳିଶ", 50: "ପଚାଶ", 100: "ଶହେ",
};
const same = WORDS.others?.same ?? [], count = (kind: "n" | "m", which: 1 | 2, from: number, to: number) => Object.entries(NUMBERS).filter(([n]) => +n >= from && +n <= to)
  .flatMap(([n, word]) => same.map((s, v) => [`e${v + 1}${kind}${n}`, s[which].replace("#", word)] as const));

export const SPOKEN: Record<string, string> = {
  // after an answer, in turn
  a1: "ବାଃ! ଆଉ ଗୋଟିଏ ଅର ଲାଗିଲା।",
  a2: "ଚକ ସୁନ୍ଦର ହେଉଛି!",
  a3: "ହାତ ଖୁବ୍ ଚାଲିଛି!",
  a4: "ଆଗକୁ ବଢ଼ନ୍ତୁ, କାରିଗର!",
  a5: "ବିଶ୍ୱକର୍ମା ଖୁସି ହେବେ!",
  a6: "ଠକ୍ ଠକ୍! ଅର ବସିଗଲା।",
  a7: "ଗଢ଼ା ଚାଲିଛି, ଚାଲନ୍ତୁ!",
  a8: "ଆଉ ଗୋଟିଏ ପାହାଚ ଆଗକୁ!",
  half2: "ବାଃ! ଆପଣଙ୍କ ଅଧା ଚକ ଗଢ଼ା ହେଲା। ଟିକିଏ ବିଶ୍ରାମ ନିଅନ୍ତୁ।",
  last: "ଏଇଟି ଶେଷ ପ୍ରଶ୍ନ! ଭଲ ଭାବେ ଭାବନ୍ତୁ।",
  done: "ସାବାସ୍! ଚବିଶଟି ଅର ଲାଗିଗଲା। ଏବେ ଚକ ଗଡ଼ାନ୍ତୁ!",
  // how many others chose the same: exactly so many, more than so many
  ...Object.fromEntries([...count("n", 1, 2, 10), ...count("m", 2, 10, 100)]),
};
