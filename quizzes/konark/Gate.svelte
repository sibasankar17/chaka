<!-- The entrance: through the road gate to Maa Ramachandi's shrine, whose silver gates open to the temple. The whole picture is the button. -->
<script lang="ts">
  import type { GateProps } from "../../web/src/own";
  import { clock, counting, time } from "../../web/src/game/event.svelte";
  import { artUrl } from "../../web/src/services/library.svelte";
  import { gatePic } from "./drawings";
  import { AT_SHRINE, ENTER, HEADER, SHRINE } from "./words";

  let { hidden, passing, enter }: GateProps = $props(); let button: HTMLButtonElement, seen = $state(false), when = $state("");
  $effect(() => { if (!hidden) { seen = true; button.focus({ preventScroll: true }); } });
  /** India time, or when it starts. */
  $effect(() => { if (hidden || passing) return; const at = counting() || time.now; when = `${clock.date(at)} · ${clock.time(at)}`; });
</script>

<!-- the button inside does the same for a keyboard -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions, a11y_interactive_supports_focus -->
<div id="gate" class={{ in: passing }} role="dialog" aria-modal="true" aria-labelledby="gatet" {hidden} onclick={e => enter(e, button.contains(e.target as Node))}>
  <h1 id="gatet">{HEADER.join(" ")}</h1>
  <p>{AT_SHRINE}<br><span id="gatetime">{when}</span></p>
  <svg id="gatepic" viewBox="0 0 880 1536" aria-hidden="true">{#if seen}{@html gatePic(artUrl, SHRINE)}{/if}</svg><div id="inside" aria-hidden="true" style:background-image={seen ? `url("${artUrl("side")}")` : undefined}></div>
  <button class="big" id="enter" bind:this={button}>{ENTER}<svg class="hand" viewBox="-20 -14 190 200" aria-hidden="true"><g transform="translate(6 4) rotate(-24)"><path d="M-15 14a15 15 0 0 1 30 0V72q14-10 26 2 16-8 24 6 16-2 16 16v36q0 46-46 46H12q-24 0-36-24l-27-42q-7-14 6-21 13-5 30 16z" /></g></svg></button>
</div>
