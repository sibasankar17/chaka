<!-- Who is this? Over the page, if there is no name yet or the server did not take it. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { W } from "../../facts";
  import { dropForm, form, groups, send } from "../../game/event.svelte";
  import { ui } from "../../game/state.svelte";
  import Chips from "./Chips.svelte";
  import Field from "./Field.svelte";

  const F = W.event.form; let go: HTMLButtonElement, name = $state<HTMLInputElement>();
  $effect(() => { if (ui.form) untrack(() => (form.name && !form.why ? go : name)?.focus()); });
</script>

<div id="who" hidden={!ui.form}><form id="whoform" autocomplete="off" onsubmit={e => { e.preventDefault(); void send(); }}>
  <h1>{F.whose}</h1>
  {#if ON_GROUPS}<label>{F.group}<Field id="wvill" bind:value={form.village} /></label><Chips id="wchips" list={groups()} bind:value={form.village} />{/if}
  <label>{F.name}<Field id="wname" bind:value={form.name} bind:box={name} tags /></label>
  <p class="seen">{F.seen}</p>
  <p id="werr" role="alert" hidden={!form.why}>{form.why}</p>
  <div class="center"><button class="big" id="wgo" disabled={form.busy} bind:this={go}>{W.play.finish}</button><button type="button" class="ghost" id="wcancel" disabled={form.busy} onclick={dropForm}>{W.common.back}</button></div>
</form></div>
