// The looks and sounds of Konark.
import type { Look } from "../../web/src/own";
import "./theme.css";
import "./wheel.css";
import { FLAME } from "./Wheel.svelte";
import { sounds } from "./sounds";

/** A carved frieze of lotus and diamond. */
const edge = `<rect width="1600" height="26" fill="#c98a30"/><rect y="21" width="1600" height="5" fill="#7a1630"/>` + Array.from({ length: 40 }, (_, i) => {
  const x = i * 40 + 20; if (i % 2) return `<path d="M${x - 13} 10.500L${x} 3L${x + 13} 10.500L${x} 18z" fill="#7a1630"/><circle cx="${x}" cy="10.500" r="2.600" fill="#f3cf7e"/>`;
  return Array.from({ length: 8 }, (_, k) => `<ellipse cx="${x}" cy="5.500" rx="2.200" ry="4" fill="#7a1630" transform="rotate(${k * 45} ${x} 10.500)"/>`).join("") + `<circle cx="${x}" cy="10.500" r="2" fill="#f3cf7e"/>`;
}).join("");
/** An oil lamp of clay. */
const lamp = `<circle cx="28" cy="18" r="17" fill="#ffb000" opacity=".22"/><path class="fl" d="M28 1Q38 16 34 24Q28 31 22 24Q18 16 28 1z" fill="#ffb000"/><path class="fl" d="M28 11Q33 19 31 24Q28 28 25 24Q23 19 28 11z" fill="#fff3c4"/><path d="M4 28Q28 36 52 28Q48 48 28 48Q8 48 4 28z" fill="#c0603a"/><path d="M4 28Q28 36 52 28" fill="none" stroke="#f3cf7e" stroke-width="3"/><path d="M14 40Q28 45 42 40" fill="none" stroke="#f3cf7e" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/>`;

export default { sounds, mark: FLAME, edge, lamp, dawn: "lobby", gateOpens: 5200, placeName: "konark" } satisfies Look;
