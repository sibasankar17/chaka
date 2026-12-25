<!-- The finished wheel rolls away: it has arrived, or it is kept until there is a signal. -->
<script lang="ts">
  import { W } from "../../facts";
  import { show } from "../../game/flow.svelte";
  import { ui } from "../../game/state.svelte";
  import type { Answer } from "../../../../engine/rules";
  import Wheel from "../parts/Wheel.svelte";
  const R = W.event.roll;
</script>

<div id="roll" hidden={!ui.roll}>
  {#if ui.roll}<div id="rollwheel"><svg viewBox="-500 -500 1000 1000" aria-hidden="true"><Wheel answers={ui.roll.answers as Answer[]} /></svg></div>{/if}
  <h1>{R.placed}</h1><p>{R.then}</p>
  <p id="late" hidden={!ui.roll?.kept && !ui.roll?.guest}>{ui.roll?.kept ? R.kept : R.guest}</p>
  <div class="center"><button class="big" id="torath" onclick={() => { ui.roll = null; show("place"); }}>{R.see}</button></div>
</div>
