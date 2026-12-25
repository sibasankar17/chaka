<!-- The finished answers go on their way: they have arrived, or they are kept until there is a signal. -->
<script lang="ts">
  import { POINTS, pick, type Answer } from "../../../../engine/rules";
  import { W, letter, num } from "../../facts";
  import { show } from "../../game/flow.svelte";
  import { ui } from "../../game/state.svelte";
  import { Whole } from "../slots";

  const R = W.event.roll; let go: HTMLButtonElement;
  /** The draw is told with one of the player's own answers, so nobody has to picture it. */
  const own = $derived.by(() => { const l = (ui.roll?.answers ?? []).flatMap((a, q) => a === null ? [] : [{ q, a: a as 0 | 1 | 2 | 3 }]); return l.length ? pick(l) : null; });
  $effect(() => { if (ui.roll) go.focus({ preventScroll: true }); });
</script>

<div id="roll" hidden={!ui.roll}>
  {#if ui.roll}<Whole answers={ui.roll.answers as Answer[]} where="sent" />{/if}
  {#if !ui.roll?.kept}<h1>{R.placed}</h1>{/if}
  {#if !ui.roll?.guest}
    {#if ON_DRAW}<p id="rollsun">{W.sun.roll}{#if own}{" "}{W.sun.yours[0]}{num(own.q + 1)}{W.sun.yours[1]}{letter(own.a)}{W.sun.yours[2]}<b>+{num(POINTS.sun)}</b>!{/if}</p>{/if}
    <p>{R.then}</p>
  {/if}
  <p id="late" hidden={!ui.roll?.kept && !ui.roll?.guest}>{ui.roll?.kept ? R.kept : R.guest}</p>
  <div class="center"><button class="big" id="torath" bind:this={go} onclick={() => { ui.roll = null; show("place"); }}>{R.see}</button></div>
</div>
