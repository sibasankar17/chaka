<!-- Who has finished, plainly. A quiz may bring its own place (screens.Place), with the same props. -->
<script lang="ts">
  import type { PlaceProps } from "../../own";
  import { W, num } from "../../facts";
  import { event, place, queue, sent } from "../../game/event.svelte";
  import { sounds } from "../../services/sound";
  import { Sign } from "../slots";

  let { hidden }: PlaceProps = $props(); const v = $derived(event.view), mine = $derived(sent.now.map(m => m.name));
  place.arrive = () => sounds.small(0, .06);
  $effect(() => { if (!hidden) queue.length = 0; });
</script>

<section class="view" id="place" {hidden}>
  <h1>{W.event.nav.place} · <b id="count">{num(v?.count ?? 0)}</b></h1>
  {#if v && !v.count}<p class="none">{W.event.board.first}</p>{/if}
  <ul class="signs">{#each v?.recent ?? [] as w}<li class={{ you: mine.includes(w.name) }}><Sign />{w.name}</li>{/each}</ul>
</section>
