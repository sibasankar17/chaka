import type { Voice } from "../../../engine/quiz";
import { store } from "./store";

class Settings {
  #voice = $state<Voice | "">(ON_VOICES ? store.get("voice", "f") : "");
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
