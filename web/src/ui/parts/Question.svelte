<!-- The question screen: board, question, story, answers, bottom row. Every part has a fixed place, whatever the question. -->
<script lang="ts">
  import type { BoardMoves } from "../../own";
  import { SHAPE, num, quiz } from "../../facts";
  import { luck, moves, passing, pick, play, stopped } from "../../game/play.svelte";
  import { asking, at, round, ui } from "../../game/state.svelte";
  import { listening, telling } from "../../game/story.svelte";
  import { Board } from "../slots";
  import { fit } from "./fit";
  import Leaf from "./Leaf.svelte";
  import Answers from "./Answers.svelte";
  import Row from "./Row.svelte";
  import Ready from "./Ready.svelte";

  const ask = $derived(quiz.questions[round.cur].ask), most = Math.max(...SHAPE.choices); let board: BoardMoves;
  $effect(() => { moves.bring = board.bring; });
</script>

<section class={["view", { done: ui.ready, plain: !ON_STORIES }]} id="build" style:--k={most} hidden={!at("build")}>
  <Board bind:this={board} choices={SHAPE.choices} answers={round.answers} heard={round.heard} now={round.cur} locked={play.lock} told={telling()} call={play.call} whole={ui.ready} live={asking() && !ui.gate}
    {pick} any={luck} {passing} {stopped} free={() => !listening()} />
  <div class="panel" id="qpanel" hidden={ui.ready}>
    <p class="q" {@attach fit(ask)}><i id="qn">{num(round.cur + 1)}</i><span id="qt">{ask}</span></p>
    {#if ON_STORIES}<Leaf />{/if}
    <Answers />
    <Row />
  </div>
  <Ready />
</section>
