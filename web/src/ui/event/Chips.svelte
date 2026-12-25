<!-- The groups to choose from. Typing narrows them; more than fit stand in two rows, and an arrow at the edge shows that there are others. -->
<script lang="ts">
  import { fitting } from "../../game/event.svelte";
  import { glide } from "../../services/env";

  let { id, list, value = $bindable() }: { id: string; list: readonly string[]; value: string } = $props();
  const shown = $derived(fitting(list, value));
  let box: HTMLElement, left = $state(false), right = $state(false);
  const edge = () => { left = box.scrollLeft > 6; right = box.scrollWidth - box.clientWidth - box.scrollLeft > 6; };
  const on = (way: 1 | -1) => () => box.scrollBy({ left: way * box.clientWidth * .75, behavior: glide });
  $effect(() => { void shown.join(); box.scrollLeft = 0; edge(); });
  $effect(() => { const seen = new ResizeObserver(edge); seen.observe(box); return () => seen.disconnect(); });
</script>

{#snippet arrow()}<svg viewBox="0 0 32 32"><path d="M13 9l7 7-7 7" /></svg>{/snippet}
<div class={["sideways", { l: left, r: right }]}>
  <div class={["chips", { many: list.length > 5 }]} {id} bind:this={box} onscroll={edge}>{#each shown as v (v)}<button type="button" onclick={() => { value = v; }}>{v}</button>{/each}</div>
  <button type="button" class="toleft" tabindex="-1" aria-hidden="true" onclick={on(-1)}>{@render arrow()}</button>
  <button type="button" class="toright" tabindex="-1" aria-hidden="true" onclick={on(1)}>{@render arrow()}</button>
</div>
