<script lang="ts">
  import type { WholeProps } from "../../own";
  import Tiles from "./Tiles.svelte";
  let { answers }: WholeProps = $props();
</script>

<div class="allTiles" aria-hidden="true"><Tiles {answers} /></div>
