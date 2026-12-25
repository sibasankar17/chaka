<!-- The plain entrance. A quiz may bring its own (screens.Gate), with the same props. -->
<script lang="ts">
  import type { GateProps } from "../../own";
  import { N, W, fill, quiz } from "../../facts";
  import Tiles from "../plain/Tiles.svelte";

  let { hidden, passing, enter }: GateProps = $props(); let door: HTMLButtonElement;
  $effect(() => { if (!hidden) door.focus({ preventScroll: true }); });
</script>

<div id="gate" class={["plain", { in: passing }]} role="dialog" aria-modal="true" aria-labelledby="gatet" {hidden}>
  <h1 id="gatet">{quiz.title}</h1>
  <div class="allTiles" aria-hidden="true"><Tiles /></div>
  <p>{ON_TOGETHER ? fill(W.event.lobby.sayForm, N) : fill(W.start.about, N, N)}</p>
  <button class="big" id="enter" bind:this={door} onclick={e => enter(e)}>{ON_TOGETHER ? W.event.lobby.join : W.start.enter}</button>
</div>
