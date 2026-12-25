// The Konark quiz: 24 questions, 24 spokes, one Sun Temple. Family gathering, December 2026.
// Questions and stories: questions.md · words: words.ts · looks, sounds and own screens: look.ts · voices, pictures: public/
import type { QuizFile } from "../../engine/quiz";
import { CLIPS, PICTURES } from "./clips";
import { ALIKE, DEMO_PEOPLE, DEMO_VILLAGES, TAGS } from "./names";
import { SPOKEN } from "./spoken";
import { VILLAGES } from "./villages";
import { HEADER, WORDS } from "./words";

export default {
  options: { together: true, secret: true, draw: true, groups: true, others: true, help: true, twice: [7, 14, 16, 20] },
  storage: "chaka-",                        // the names of version 1, so that a game begun there goes on here
  header: HEADER, words: WORDS,
  page: { lang: "or", colour: "#4a0d1d", icon: "art/icon.png", preload: ["font/or.woff2"] },
  voices: { speakers: ["f", "m"], clips: CLIPS, spoken: SPOKEN },
  pictures: PICTURES, effects: ["wood", "stone", "bell"],
  event: {
    terms: { one: "wheel", many: "wheels", draw: "the Sun wheel" }, groups: VILLAGES, tags: TAGS, sounds: ALIKE, zone: 330, sample: { people: DEMO_PEOPLE, groups: DEMO_VILLAGES } },      // India time
} satisfies QuizFile;
