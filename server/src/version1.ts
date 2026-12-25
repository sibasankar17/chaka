// Pages of version 1 may still be open on a phone. They ask by plain requests, and hear the whole view over their socket.
// This file goes when no such page can be left.
import type { Desk, View } from "../../engine/protocol";

export const OLD: Record<string, string> = { live: "GET", state: "GET", join: "POST", mine: "POST", admin: "POST" };
const phone = <T extends object>(list: readonly T[]) => list.map(x => ({ ...x, src: "phone" }));
export const oldView = (v: View) => ({ ...v, recent: phone(v.recent), ...(v.top && { top: phone(v.top) }) });
export const oldDesk = (d: Desk) => ({ ...d, recent: phone(d.recent), entries: phone(d.entries), ...(d.top && { top: phone(d.top) }) });
