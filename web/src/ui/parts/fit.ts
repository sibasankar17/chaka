// Words that need more room than they have get smaller letters, step by step. Nothing else on the page moves.
const STEPS = ["1", ".84", ".72", ".62"];

/** For a box whose last child is the text; its letters are var(--fit) of their normal size. `_text`, `_beside`: a new text, or something that comes to stand beside it, is measured again. */
export const fit = (_text: string, _beside = false) => (el: HTMLElement) => {
  const room = () => {
    const r = document.createRange(), s = getComputedStyle(el); r.selectNodeContents(el.lastChild!);
    return r.getClientRects().length * parseFloat(s.lineHeight) <= el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) + 1;
  };
  const measure = () => { if (el.isConnected && el.clientHeight) for (const s of STEPS) { el.style.setProperty("--fit", s); if (room()) return; } };
  measure(); const seen = new ResizeObserver(measure); seen.observe(el); void document.fonts?.ready.then(measure);
  return () => seen.disconnect();
};
