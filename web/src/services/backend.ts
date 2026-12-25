import { ONLINE } from "./env";
import { Link, type Backend } from "./link.svelte";
import type { Demo } from "./demo.svelte";

/** The demo is a part of its own, never fetched by a phone at the event. */
export const demo: Demo | null = !ON_TOGETHER || ONLINE ? null : new (await import("./demo.svelte")).Demo();
export const backend: Backend = ON_TOGETHER ? demo ?? new Link() : null!;
