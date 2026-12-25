// Facts about where the game runs.
export const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** The server's address from config.js. If that small file got lost on a weak signal, it is asked for again: the page must not
 *  quietly become a demo, whose answers nobody receives. */
async function address(): Promise<string> {
  for (let wait = 500; typeof API === "undefined"; wait = Math.min(8000, wait * 2)) {
    const src = document.querySelector<HTMLScriptElement>('script[src^="config.js"]')?.src; if (!src) break;
    const here = await new Promise<boolean>(done => { const s = document.createElement("script"); s.src = src; s.onload = () => done(true); s.onerror = () => done(false); document.head.append(s); });
    if (here) break; await pause(wait);
  }
  return typeof API === "string" ? API : "";
}
export const SERVER = ON_TOGETHER ? await address() : "", ONLINE = !!SERVER;
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Behaviour of a scroll that a script starts. */
export const glide: ScrollBehavior = calm ? "auto" : "smooth";
export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not on this phone */ } };
export const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
/** A phone on a saving or very slow connection. */
export const thrifty = () => { const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection; return !!c && (!!c.saveData || /2g/.test(c.effectiveType || "")); };
