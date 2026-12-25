<!-- The answers of the question on show. They are carved in one by one, and only then can they be tapped. -->
<script lang="ts">
  import type { Letter } from "../../../../engine/rules";
  import { COLOURS, W, letter, openKey, quiz } from "../../facts";
  import { CARVE, play, tapAnswer } from "../../game/play.svelte";
  import { hop, round } from "../../game/state.svelte";
  import { fit } from "./fit";

  const q = $derived(round.cur), chosen = $derived(round.answers[q]);
  /** Shown at once, if this quiz does not hide it. */
  const right = $derived(openKey && chosen !== null ? openKey[q] : null);
</script>

<div class={["opts", { wait: play.carving === q }]} id="opts" style:--guessword={ON_HELP ? JSON.stringify(W.help.guess) : undefined}>
  {#key q}
    {#each quiz.questions[q].options as text, a}
      <button class={["opt", { on: chosen === a, guess: ON_HELP && chosen === null && round.guess[q] === a, hop: ON_HELP && hop.on && hop.a === a, good: right === a, wrong: right !== null && right !== a && chosen === a, over: right !== null && right !== a && chosen !== a }]}
        data-a={a} aria-pressed={chosen === a}
        style:--c={COLOURS[a]} style:--d="{CARVE.first + a * CARVE.gap}ms" onclick={() => tapAnswer(a as Letter)} {@attach fit(text, ON_HELP && chosen === null && round.guess[q] === a)}><span>{letter(a as Letter)}</span>{text}</button>
    {/each}
  {/key}
</div>
