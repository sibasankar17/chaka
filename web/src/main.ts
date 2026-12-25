import "./start";

/** From the second visit on, the page opens without a signal. If the signal was too weak to keep all its parts, it is tried again. */
async function keep(wait = 20000) {
  const again = () => setTimeout(() => void keep(Math.min(3e5, wait * 2)), wait);
  try { const w = (await navigator.serviceWorker.register("sw.js")).installing; w?.addEventListener("statechange", () => { if (w.state === "redundant") again(); }); } catch { again(); }
}
if (import.meta.env.PROD && navigator.serviceWorker) void keep();
