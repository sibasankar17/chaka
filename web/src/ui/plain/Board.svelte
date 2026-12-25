<!-- The plain board of the question screen: tap a number to get its question; the last tile picks an open one. -->
<script lang="ts">
  import type { BoardProps } from "../../own";
  import { W } from "../../facts";
  import { calm, pause } from "../../services/env";
  import { sounds } from "../../services/sound";
  import Tiles from "./Tiles.svelte";

  let { choices, answers, heard, now, told, call, whole, pick, any }: BoardProps = $props(); let over = $state(-1);
  /** A light hops from tile to tile, slower and slower, and stops at the question. */
  export async function bring(q: number) {
    if (calm) return; const n = choices.length, from = now < 0 ? 0 : now, way = ((q - from) % n + n) % n, hops = way + n * Math.ceil((14 - way) / n);
    for (let i = 1; i <= hops; i++) { over = (from + i) % n; sounds.knock(0, .25); await pause(40 + 260 * (i / hops) ** 4); }
    over = -1;
  }
</script>

<div id="tiles" class={{ call, told }} role="group" aria-label={W.play.board}>
  <Tiles {answers} now={whole ? -1 : now} marks={heard} {over} {pick} more={whole ? undefined : anyTile} />
</div>
{#snippet anyTile()}<button class="tile any" id="any" aria-label={W.play.any} onclick={any}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c2 0 3.300-1.600 4.400-3.500M13.200 10C14.300 8.300 15.600 7 17.500 7H21M18.500 4L21.500 7l-3 3M18.500 14l3 3-3 3" /></svg></button>{/snippet}
