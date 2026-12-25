<!-- The Sun wheel: under the pointer stands the question that is drawn. -->
<script lang="ts">
  import type { DrawProps } from "../../web/src/own";
  import Wheel from "./Wheel.svelte";
  let { answers, now, turned, moving }: DrawProps = $props();
  // before the first spin it turns slowly by itself; the spin begins where it stands at that moment, and this rest is gone after two rounds
  let pic: SVGSVGElement, rest = $state(0); const idle = $derived(now < 0 && !moving);
  $effect.pre(() => { if (!moving) { rest = 0; return; } if (pic?.matches(".idle")) { const m = new DOMMatrix(getComputedStyle(pic).transform); rest = Math.atan2(m.b, m.a) * 180 / Math.PI; } });
  const angle = $derived(turned + rest * Math.max(0, 1 + turned / 720));
</script>

<div class="sunbox"><i></i><div id="sunwheel" style:transform="rotate({angle}deg)"><svg viewBox="-500 -500 1000 1000" aria-hidden="true" class={{ idle }} bind:this={pic}><Wheel {answers} {now} /></svg></div></div>
