<script lang="ts">
  import type { Desk } from "../../../engine/protocol";
  import { LIMITS } from "../../../engine/rules";
  import { same } from "../../../engine/text";
  import { T, entries, line } from "./desk.svelte";

  let { d }: { d: Desk } = $props();
  let text = $state(""), dirty = $state(false), writing = $state(false), box = $state<HTMLTextAreaElement>();
  // the list follows the server, but never while somebody is changing it here
  $effect(() => { const list = d.places.join("\n"); if (!dirty && !writing) text = list; });
  async function save(e: SubmitEvent) {
    e.preventDefault(); box?.blur(); const all = text.split("\n").map(x => x.trim()).filter(Boolean), list = all.filter((x, i) => all.findIndex(y => same(y) === same(x)) === i).slice(0, LIMITS.groups);
    if (await line.act("places", { list })) { dirty = false; const n = line.data?.places.length; line.say(n ? `Saved. ${n} ${n === 1 ? "village is" : "villages are"} on every phone.` : "Saved. The list is empty."); }
  }
  const rename = (v: string) => { line.editing = { title: `Rename the village on all its ${T.many}`, name: null, village: v, which: { from: v }, seen: line.seen }; };
</script>

<form class="card" id="placeform" onsubmit={save}><h2>Villages</h2><p>One village on each line. People tap theirs instead of typing it.</p>
  <textarea id="places" aria-label="Villages, one on each line" bind:this={box} bind:value={text} oninput={() => { dirty = true; }} onfocus={() => { writing = true; }} onblur={() => { writing = false; }}></textarea><button>Save villages</button>
  <div id="typedbox" hidden={!d.typed.length}><p>Used on the {T.many} so far. If one village is written in two ways, rename it so that the village cup is fair.</p>
    <ul class="list" id="typed">{#each d.typed as t (t.v)}<li><span>{t.v}<small>{entries(t.n)}</small></span><button type="button" data-v={t.v} onclick={() => rename(t.v)}>Rename</button></li>{/each}</ul></div></form>
