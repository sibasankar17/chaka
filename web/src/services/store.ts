// What a phone remembers. The names are those of v1.0, so a game begun there goes on here.
// The right answers are never written here.
import type { JoinBody } from "../../../engine/protocol";
import type { Answer } from "../../../engine/rules";
import type { Voice } from "../../../data/clips";

export interface MyWheel { id: string; token: string; place: number; name: string; answers: string }
export interface Kept {
  voice: Voice; auto: boolean | null; awake: boolean; full: boolean; geared: number;
  me: { name: string; village: string }; village: string;
  at: number; draft: Answer[] | null; helped: number[]; heard: number[];
  run: string | null; firsts: string;
  mine: MyWheel[]; outbox: JoinBody[]; refused: { name: string; why: string }[];
  seen: { state: string; start: number | null; skew: number; at: number } | null;
  nextsheet: number;
}
export const store = {
  get<K extends keyof Kept>(k: K, otherwise: Kept[K]): Kept[K] { try { return JSON.parse(localStorage.getItem("chaka-" + k)!) ?? otherwise; } catch { return otherwise; } },
  set<K extends keyof Kept>(k: K, v: Kept[K]) { try { localStorage.setItem("chaka-" + k, JSON.stringify(v)); } catch { /* private window or full */ } },
};
