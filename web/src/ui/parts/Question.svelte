<!-- The question screen: wheel, question, story, answers, bottom row. Every part has a fixed place, whatever the question. -->
<script lang="ts">
  import { SHAPE, num, quiz } from "../../facts";
  import { at, round, ui } from "../../game/state.svelte";
  import { fit } from "./fit";
  import PlayWheel from "./PlayWheel.svelte";
  import Leaf from "./Leaf.svelte";
  import Answers from "./Answers.svelte";
  import Row from "./Row.svelte";
  import Ready from "./Ready.svelte";

  const ask = $derived(quiz.questions[round.cur].ask), most = Math.max(...SHAPE.choices);
</script>

<section class={["view", { done: ui.ready, plain: !ON_STORIES }]} id="build" style:--k={most} hidden={!at("build")}>
  <PlayWheel />
  <div class="panel" id="qpanel" hidden={ui.ready}>
    <p class="q" {@attach fit(ask)}><i id="qn">{num(round.cur + 1)}</i><span id="qt">{ask}</span></p>
    {#if ON_STORIES}<Leaf />{/if}
    <Answers />
    <Row />
  </div>
  <Ready />
</section>
