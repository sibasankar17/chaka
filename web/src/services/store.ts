// What a phone remembers. Every quiz has its own names here. The right answers are never written down.
import type { JoinBody } from "../../../engine/protocol";
import type { Answer } from "../../../engine/rules";
import type { Voice } from "../../../engine/quiz";
import { quiz } from "../handed";

export interface MyWheel { id: string; token: string; place: number; name: string; answers: string; guest?: true }
export interface Kept {
  voice: Voice | ""; auto: boolean | null; awake: boolean; full: boolean; geared: number;
  me: { name: string; village: string }; village: string;
  at: number; draft: Answer[] | null; helped: number[]; heard: number[];
  run: string | null; firsts: string;
  mine: MyWheel[]; outbox: JoinBody[]; refused: { name: string; why: string; entry?: JoinBody }[];
  seen: { state: string; start: number | null; skew: number; at: number; round?: string } | null;
}
export const store = {
  get<K extends keyof Kept>(k: K, otherwise: Kept[K]): Kept[K] { try { return JSON.parse(localStorage.getItem(quiz.storage + k)!) ?? otherwise; } catch { return otherwise; } },
  set<K extends keyof Kept>(k: K, v: Kept[K]) { try { localStorage.setItem(quiz.storage + k, JSON.stringify(v)); } catch { /* private window or full */ } },
};
