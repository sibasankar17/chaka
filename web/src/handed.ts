// The chosen quiz, handed over by the build (tools/plugin.ts). It is imported, not passed on by a first script: a build with
// two pages puts shared parts into files of their own, and only imports keep their order there.
export { default as quiz } from "virtual:quiz";
