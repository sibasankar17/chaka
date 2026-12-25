// What the server and the phones say to each other.
export type State = "waiting" | "open" | "closed" | "revealed";
export interface Spin { q: number; a: string; hits: number; names?: string[] }
export interface Lobby { n: number; names: string[]; villages: string[] }
/** How many entries chose each of the answers, question by question. Never how many were right:
 *  beside these numbers that would give the key away. */
export interface Stats { c: number[][] }
export interface Marks { score: number; rank: number; built: number; right: number; sun: number; own: number }
export interface Winner extends Marks { id: string; name: string; village: string }
export interface Awards {
  twins?: { same: number; who: { name: string; village: string }[] } | null;
  cup?: { village: string; n: number; avg: number } | null;
}

/** What anybody may see. Scores appear only once the organiser reveals them. */
export interface View {
  now: number; round: string; start: number | null; state: State; count: number;
  places: string[]; villages: { v: string; n: number }[]; recent: { name: string }[];
  spins: Spin[]; lobby?: Lobby | null; stats?: Stats | null; top?: Winner[] | null; awards?: Awards | null;
}
export interface Joined { id: string; name: string }

export interface JoinBody { req: string; round?: string; name: string; village: string; answers: string; helped: number }
/** `guest`: it came too late for the contest. */
export interface JoinReply { id: string; token: string; place: number; guest?: true; view: View }
export interface MineBody { list: { id: string; token: string }[] }
export interface MyResult extends Partial<Marks> { id: string; name: string; place: number; answers?: string; guest?: true }
/** The right answers are here only after the reveal, and only for somebody who has an entry. */
export interface MineReply { mine: MyResult[]; of: number; key?: string }

export interface DeskEntry extends Marks { id: string; name: string; village: string; answers: string; at: number; helped: number; guest?: true }
/** What the organiser sees. `lobby` is only the number of lamps here; `started`: about how many people have begun an entry and not sent it.
 *  `crossed`: a spin or the right answers have been seen, so what comes now is a guest, even if that was taken back. */
export interface Desk extends Omit<View, "lobby"> {
  key: boolean; screens: number; lobby: number; started: number; crossed: boolean; entries: DeskEntry[]; typed: { v: string; n: number }[]; pass?: string;
}

/* ---------- one endpoint: a list of commands goes up, news comes down ---------- */
export const PLAYER = ["join", "lamp", "firsts", "mine"] as const;
export const DOOR = ["login", "logout", "desk"] as const;
export const STEERING = ["open", "close", "reveal", "countdown", "stop_countdown", "spin", "unspin", "reset"] as const;
export const CARE = ["note", "places", "edit", "remove"] as const;
export type Do = (typeof PLAYER | typeof DOOR | typeof STEERING | typeof CARE)[number];
/** `id` counts up on each phone; the reply names it. */
export interface Command { id: number; do: Do; data?: unknown }
/** What the organiser's page showed when a button was pressed: if it is no longer so, the command is refused as stale. */
export interface Seen { round: string; state?: State; spins?: number }
export type Reply = { re: number; ok: unknown } | { re: number; error: string; status: number };
/** Server to phone: the whole view when the socket opens, then only what changed; `null` takes a part away.
 *  `joined`: the entries that have come since the last time, at most 12 of them. */
export type Push = { view: View } | { patch: Partial<Record<keyof View, unknown>>; joined?: Joined[] } | { note: string } | { desk: Desk } | Reply;
