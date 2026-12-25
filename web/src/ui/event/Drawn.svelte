<!-- The draw: a question and one of its answers, and +10 for everybody who chose it. Each phone says whether it was hit. -->
<script lang="ts">
  import "../styles/sun.css";
  import { LETTERS, POINTS, letterOf } from "../../../../engine/rules";
  import { W, fill, letter, num } from "../../facts";
  import { board, demoReveal, demoSpin, hitBy, marked, spins } from "../../game/board.svelte";
  import { caught } from "../../game/event.svelte";
  import { ONLINE } from "../../services/env";
  import { Draw } from "../slots";

  const S = W.sun, B = W.event.board, s = $derived(spins()[board.drawn - 1]), hit = $derived(hitBy(board.drawn)), more = $derived(s?.names ? s.hits - s.names.length : 0);
</script>

<h1>{S.title}</h1>
{#if board.part === "sun"}<Draw answers={marked(board.drawn)} now={s?.q ?? -1} turned={board.rot} moving={!board.telling} />{/if}
<div id="sunsay" role="status">
  {#if !board.telling}…
  {:else if s}<b>{S.landed[0]}{num(s.q + 1)}{S.landed[1]}{letter(letterOf(s.a) ?? LETTERS[0])}</b><br>{S.hands}<br>{num(s.hits)}{S.hits}
    {#if hit.own.length}<div class={hit.won.length ? "got" : "miss"}>{#if hit.won.length}{fill(S.got, hit.won.length * POINTS.sun)}{#if hit.own.length > 1}<small>{hit.won.map(m => m.name || m.id).join(", ")}</small>{/if}{:else}{S.missed}{/if}<small>{S.total} +{num(caught() * POINTS.sun)}</small></div>{/if}
  {:else}<b class="wait">{B.wait}</b><br>{S.wait}{/if}
</div>
<div class="fresh" id="sunnames">{#if board.telling && s?.names}{#each s.names as name}<span>{name}</span>{/each}{#if more > 0}<span>+{num(more)}</span>{/if}{/if}</div>
{#if !ONLINE}<div class="center"><button class="big" id="sunspin" disabled={!board.telling} onclick={demoSpin}>{S.spin}</button><button class="big alt" id="reveal" onclick={demoReveal}>{B.reveal}</button></div>{/if}
