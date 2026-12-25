<!-- The way to one's own answers; after the reveal with place and points. -->
<script lang="ts">
  import { W, num } from "../../facts";
  import { results } from "../../game/board.svelte";
  import { myEntries, resultOf } from "../../game/event.svelte";
  import { show } from "../../game/flow.svelte";
  import { Sign } from "../slots";

  const O = W.event.own, all = $derived(myEntries()), told = $derived(all.length === 1 ? resultOf(all[0].id) : null);
</script>

<button class="mycard" onclick={() => show("own")}><Sign /><span>{O.see}<small>{told?.rank ? `${O.place} ${num(told.rank)} · ${O.total} ${num(told.score ?? 0)}${results.now?.key ? ` · ${W.review.right}` : ""}` : all.map(m => m.name).reverse().join(", ")}</small></span></button>
