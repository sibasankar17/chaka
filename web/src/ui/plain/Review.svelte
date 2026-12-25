<script lang="ts">
  import type { ReviewProps } from "../../own";
  import Tiles from "./Tiles.svelte";
  let { answers, marks, label, pick }: ReviewProps = $props();
</script>

<div class="allTiles review" role="group" aria-label={label}><Tiles {answers} {marks} {pick} most={52} /></div>
