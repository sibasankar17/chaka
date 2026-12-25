/** Made by tools/plugin.ts for the chosen quiz. */
declare module "virtual:quiz" {}
declare module "virtual:look" { const look: import("./own").Look; export default look; }
declare module "virtual:screens" { const screens: import("./own").Screens; export default screens; }
/** The quiz's options, as constants: what hangs on a false one is left out of the page. */
declare const ON_TOGETHER: boolean, ON_SECRET: boolean, ON_SUNWHEEL: boolean, ON_GROUPS: boolean, ON_OTHERS: boolean, ON_HELP: boolean, ON_TWICE: boolean;
declare const ON_STORIES: boolean, ON_VOICES: boolean, ON_PICTURES: boolean, ON_HOOKS: boolean;
declare const VOICE_V: string, ART_V: string;
declare const API: string | undefined;      // from config.js; empty = demo mode: sample people, nothing saved
