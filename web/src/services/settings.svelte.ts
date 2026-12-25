import type { Voice } from "../../../engine/quiz";
import { quiz } from "../handed";
import { store } from "./store";

/** The voice that was chosen, if this quiz has it; "": text only. */
function chosen(): Voice | "" {
  const all = quiz.voices?.speakers ?? [], first = all[0] ?? "", v = store.get("voice", first); return v === "" || all.includes(v) ? v : first;
}

class Settings {
  #voice = $state<Voice | "">(ON_VOICES ? chosen() : "");
  #auto = $state(store.get("auto", null));
  #awake = $state(store.get("awake", true));
  #full = $state(store.get("full", false));
  #geared = $state(store.get("geared", 0));
  /** All sound off: only for now, never remembered. */
  muted = $state(false);

  get voice() { return this.#voice; } set voice(v) { this.#voice = v; store.set("voice", v); }
  /** Stories come by themselves; null: never touched. */
  get auto() { return this.#auto; } set auto(v) { this.#auto = v; store.set("auto", v); }
  get awake() { return this.#awake; } set awake(v) { this.#awake = v; store.set("awake", v); }
  get full() { return this.#full; } set full(v) { this.#full = v; store.set("full", v); }
  /** The settings have been opened once. */
  get found() { return !!this.#geared; } set found(v) { this.#geared = +v; store.set("geared", +v); }
}
export const settings = new Settings();
