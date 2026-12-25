<!-- Under the answers: back, the wheel's help, next. -->
<script lang="ts">
  import { W, letter, num } from "../../facts";
  import { counting, left, share } from "../../game/help.svelte";
  import { step } from "../../game/play.svelte";
  import { hop, round } from "../../game/state.svelte";
  import { second } from "../../game/story.svelte";

  const guess = $derived(round.guess[round.cur]);
</script>

<div class="row">
  <button class="ghost" id="prev" onclick={() => step(-1)}>{W.play.prev}</button>
  {#if ON_HELP}<div id="aid" class={{ off: !counting() }}><i id="aidn" style:--p={share()}>{guess != null ? letter(guess) : num(left())}</i><span id="aidt">{hop.on ? W.help.thinking : W.help.guess}</span></div>{/if}
  <button class={["ghost", { call: ON_TWICE && second.ask }]} id="next" onclick={() => step(1)}>{ON_TWICE && second.ask ? W.twice.keep : W.play.next}</button>
</div>
