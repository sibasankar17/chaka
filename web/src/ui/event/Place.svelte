<!-- Everybody's finished wheels, plainly. A quiz may bring its own place (screens.Place), with the same props. -->
<script lang="ts">
  import type { PlaceProps } from "../../own";
  import { W, num } from "../../facts";
  import { event } from "../../game/event.svelte";
  import Mini from "../parts/Mini.svelte";
  let { hidden }: PlaceProps = $props(); const v = $derived(event.view);
</script>

<section class="view" id="place" {hidden}>
  <h1>{W.event.nav.place} · <b id="count">{num(v?.count ?? 0)}</b></h1>
  <ul class="wheels">{#each v?.recent ?? [] as w}<li><Mini />{w.name}</li>{/each}</ul>
</section>
