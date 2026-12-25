// Konark's own screens and pictures: everything that is a wheel.
import type { Screens } from "../../web/src/own";
import Gate from "./Gate.svelte";
import Mini from "./Mini.svelte";
import OwnWheel from "./OwnWheel.svelte";
import PlayWheel from "./PlayWheel.svelte";
import SunWheel from "./SunWheel.svelte";
import Temple from "./Temple.svelte";
import WholeWheel from "./WholeWheel.svelte";

export default { Gate, gateOpens: 5200, Place: Temple, placeName: "konark", Board: PlayWheel, Whole: WholeWheel, Review: OwnWheel, Draw: SunWheel, Sign: Mini } satisfies Screens;
