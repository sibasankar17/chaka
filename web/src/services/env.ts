// Facts about where the game runs.
declare const API: string | undefined;      // from config.js; empty = demo mode: sample people, nothing saved
declare const VOICE_V: string, ART_V: string;
export const SERVER = typeof API === "string" ? API : "", ONLINE = !!SERVER;
export const VOICE_VERSION = VOICE_V, ART_VERSION = ART_V;
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Behaviour of a scroll that a script starts. */
export const glide: ScrollBehavior = calm ? "auto" : "smooth";
export const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not on this phone */ } };
export const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
/** A phone on a saving or very slow connection. */
export const thrifty = () => { const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection; return !!c && (!!c.saveData || /2g/.test(c.effectiveType || "")); };
