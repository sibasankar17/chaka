<!-- The plain picture of a quiz: a numbered tile for every question, in the colour of its answer. The tiles take the size that fills the room. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import "../styles/tiles.css";
  import type { Answer } from "../../../../engine/rules";
  import { COLOURS, N, num } from "../../facts";

  let { answers = [], now = -1, marks, over = -1, pick, more, most = 64 }: {
    answers?: readonly Answer[]; now?: number;
    /** A dot in the corner of these. */
    marks?: readonly boolean[];
    /** The tile that is passed by at this moment. */
    over?: number;
    /** With it the tiles are buttons. */
    pick?: (q: number) => void;
    /** One more tile, at the end. */
    more?: Snippet;
    /** The largest tile, in pixels. */
    most?: number;
  } = $props();
  const GAP = 6, all = $derived(N + (more ? 1 : 0)); let w = $state(0), h = $state(0);
  /** As many in a row as give the largest tiles. */
  const best = $derived.by(() => {
    let across = 1, size = 0;
    for (let c = 1; c <= all; c++) { const s = Math.min((w - GAP * (c - 1)) / c, (h - GAP * (Math.ceil(all / c) - 1)) / Math.ceil(all / c)); if (s > size + .5) { size = s; across = c; } }
    return { across, size: Math.max(0, Math.min(most, Math.floor(size))) };
  });
</script>

<div class="tiles" bind:clientWidth={w} bind:clientHeight={h}><div style:--s="{best.size}px" style:--gap="{GAP}px" style:grid-template-columns="repeat({best.across}, {best.size}px)">
  {#each { length: N } as _, q}
    {const a = $derived(answers[q] ?? null)}{const look = $derived(["tile", a !== null && `a${a}`, { full: a !== null, now: q === now, over: q === over, marked: marks?.[q] }])}
    {#if pick}<button class={look} data-q={q} style:--c={a === null ? undefined : COLOURS[a]} aria-current={q === now ? "true" : undefined} onclick={() => pick(q)}>{num(q + 1)}</button>
    {:else}<span class={look} data-q={q} style:--c={a === null ? undefined : COLOURS[a]}>{num(q + 1)}</span>{/if}
  {/each}
  {@render more?.()}
</div></div>
