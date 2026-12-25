<!-- A box to write in. ✕ clears it; with `tags` the other sign brings another game tag. It stands inside its label. -->
<script lang="ts">
  import { W } from "../../facts";
  import { TAGGED, isTag, newTag } from "../../game/event.svelte";
  import { sounds } from "../../services/sound";

  let { id, value = $bindable(), tags = false, box = $bindable() }: { id: string; value: string; tags?: boolean; box?: HTMLInputElement } = $props();
  let turns = $state(0);
  // the phone's own message about an empty box, in the quiz's words; it goes as soon as something stands there
  $effect(() => { void value; box?.setCustomValidity(""); });
</script>

<span class="field">
  <input {id} maxlength="40" required placeholder=" " bind:value bind:this={box}
    oninvalid={e => e.currentTarget.setCustomValidity(W.common.writeHere)} onfocus={() => { if (tags && isTag(value)) box?.select(); }}>
  <button type="button" aria-label={W.common.clear} onclick={() => { value = ""; box?.focus(); }}>✕</button>
  {#if tags && TAGGED}<button type="button" class="retag" aria-label={W.event.form.other} onclick={() => { value = newTag(); sounds.knock(0, .3); turns++; }}>
    <svg viewBox="-20 -20 40 40" aria-hidden="true" style:transform="rotate({turns * 180}deg)"><circle r="17" />{#each [0, 45, 90, 135] as d}<path d="M0-17V17" transform="rotate({d})" />{/each}<circle class="hub" r="5" /></svg>
  </button>{/if}
</span>
