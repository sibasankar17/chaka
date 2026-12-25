// The one line in the header: what the game has to say.
export const line = $state({ text: "", no: 0 });      // no: new with every word, so that it fades in again
let gone = 0;
export function unsay() { clearTimeout(gone); line.text = ""; }
export function say(text: string, ms = 2600) { line.text = text; line.no++; clearTimeout(gone); gone = window.setTimeout(unsay, ms); }
