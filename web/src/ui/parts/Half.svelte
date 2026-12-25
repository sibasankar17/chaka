<!-- Half of the wheel, and its last quarter: it fills the screen for a moment. A tap goes on. -->
<script lang="ts">
  import { tapHalf } from "../../game/play.svelte";
  import { round, ui } from "../../game/state.svelte";
  import Wheel from "./Wheel.svelte";
</script>

<!-- it goes on by itself, so a keyboard needs nothing here -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div id="half" role="status" hidden={!ui.half} onclick={tapHalf}>
  {#if ui.half}<div id="halfwheel"><svg viewBox="-500 -500 1000 1000" aria-hidden="true"><Wheel answers={round.answers} /></svg></div>{/if}
  <h1 id="halft">{ui.half?.line}</h1><p id="halfp">{ui.half?.more}</p>
</div>
