// The list of all entries, as a file for a spreadsheet.
import type { DeskEntry } from "../../../engine/protocol";
import { quiz } from "../facts";
import { when } from "./desk.svelte";

/** A name that looks like a formula must not become one. */
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export function saveList(entries: readonly DeskEntry[]) {
  const head = ["No", "Name", "Village", "Points", "Built", "Right", "Sun", "Surprise", "Rank", "Answers", "Time"];
  const rows = entries.map(e => [e.id, e.name, e.village, e.score, e.built, e.right, e.sun, e.own, e.guest ? "guest" : e.rank, e.answers, when(e.at)]);
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...rows].map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  a.download = quiz.name + "-entries.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
