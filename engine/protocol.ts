// What the server and the phones say to each other.
export type State = "waiting" | "open" | "closed" | "revealed";
export type Source = "phone" | "paper";
export interface Spin { q: number; a: string; hits: number; names?: string[] }
export interface Lobby { n: number; names: string[]; villages: string[] }
/** How many wheels chose each of the four answers, question by question. Never how many were right:
 *  beside these numbers that would give the key away. */
export interface Stats { c: number[][] }
export interface Marks { score: number; rank: number; built: number; right: number; sun: number; own: number }
export interface Winner extends Marks { id: string; name: string; village: string; src: Source }
export interface Awards {
  twins?: { same: number; who: { name: string; village: string }[] } | null;
  cup?: { village: string; n: number; avg: number } | null;
}

/** What anybody may see. Scores appear only once the organiser reveals them. */
export interface View {
  now: number; start: number | null; state: State; count: number;
  places: string[]; villages: { v: string; n: number }[]; recent: { name: string; src: Source }[];
  spins: Spin[]; lobby?: Lobby | null; stats?: Stats | null; top?: Winner[] | null; awards?: Awards | null;
}
export interface Joined { id: string; name: string }

export interface JoinBody { req: string; src: Source; sheet?: string; name: string; village: string; answers: string; helped: number }
export interface JoinReply { id: string; token: string; place: number; view: View }
export interface MineBody { list: { id: string; token: string }[] }
export interface MyResult extends Partial<Marks> { id: string; name: string; place: number; answers?: string }
/** The right answers are here only after the reveal, and only for somebody who has a wheel. */
export interface MineReply { mine: MyResult[]; of: number; key?: string }

export interface DeskEntry extends Marks { id: string; name: string; village: string; src: Source; answers: string; at: number; helped: number }
/** What the organiser sees. `lobby` is only the number of lamps here. */
export interface Desk extends Omit<View, "lobby"> {
  key: boolean; screens: number; lobby: number; entries: DeskEntry[]; typed: { v: string; n: number }[]; pass?: string;
}

/** One socket carries everything: a call costs a twentieth of a web request. */
export interface Call { call: "join" | "mine" | "admin"; id: number; body: object; auth?: string }
export type Reply = { re: number; ok: unknown } | { re: number; error: string; status: number };
/** Server to phone: the whole view when the socket opens, then only what changed; `null` takes a part away. */
export type Push = { view: View } | { patch: Partial<Record<keyof View, unknown>>; joined?: Joined } | { note: string } | { desk: Desk } | Reply;
