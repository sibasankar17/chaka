<!-- A light runs over the tiles and stops at the question that is drawn. -->
<script lang="ts">
  import type { DrawProps } from "../../own";
  import { N } from "../../facts";
  import Tiles from "./Tiles.svelte";
  let { answers, now, turned, moving }: DrawProps = $props();
  const over = $derived(moving ? ((Math.round(-turned * N / 360) % N) + N) % N : -1);
</script>

<div class="allTiles" aria-hidden="true"><Tiles {answers} {now} {over} /></div>
