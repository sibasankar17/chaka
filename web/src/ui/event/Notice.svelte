<!-- The line under the header: wheels that wait or were refused, and how far the event is. -->
<script lang="ts">
  import { W } from "../../facts";
  import { notice, refused, why } from "../../game/event.svelte";
  import { ui } from "../../game/state.svelte";
  const n = $derived(notice());
</script>

<div id="notice" role="status" hidden={!n} inert={ui.gate}>
  {#if n && "bad" in n}{#each n.bad as b, i}{#if i}<br>{/if}<b>{b.name}:</b> {why(b.why)}{/each} <button class="ghost" id="seen" onclick={() => { refused.now = []; }}>{W.common.understood}</button>
  {:else if n}{n.text}{/if}
</div>
