<!-- The first eight race to their points; then the winners in their order, one's own answers, and the awards. -->
<script lang="ts">
  import { tick } from "svelte";
  import { N, STEP, W, num } from "../../facts";
  import { board, demoBack } from "../../game/board.svelte";
  import { event } from "../../game/event.svelte";
  import { ONLINE, calm } from "../../services/env";
  import { Sign } from "../slots";
  import MyCard from "./MyCard.svelte";
  import Points from "./Points.svelte";

  const B = W.event.board, most = $derived(Math.max(N, ...board.lanes.map(l => l.p.score))), won = $derived(board.over ? event.view?.awards ?? {} : {});
  let box: HTMLElement;
  // from the order of the race to the order of the winners: every lane moves to its place
  $effect.pre(() => {
    if (!board.over || calm || board.again || !box) return;
    const lanes = [...box.querySelectorAll<HTMLElement>(".lane")], was = lanes.map(e => e.getBoundingClientRect().top);
    void tick().then(() => lanes.forEach((e, i) => { const d = was[i] - e.getBoundingClientRect().top; if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.3,1.3,.5,1)" }); }));
  });
</script>

<h1 id="racetitle">{board.over ? `${board.lanes.filter(l => l.p.rank === 1).map(l => l.p.name).join(" · ")} ${B.won}` : B.race}</h1>
{#if !ONLINE}<span class="demo">{B.sample}</span>{/if}
<div id="lanes" bind:this={box}>
  {#each board.lanes as l, i (l.p.id)}
    <div class={["lane", board.over && `r${l.p.rank}`, { stopped: l.stopped }]} data-id={l.p.id}>
      <div class="rk">{board.over ? num(l.p.rank) : ""}</div>
      <div><div class="nm">{l.p.name}<small>{l.p.village}</small></div><div class="track">{#if board.over}<Points of={l.p} />{:else}<div class="rw" style:left="{l.v / most * 100}%"><Sign turned={l.v * STEP * 1.6} /></div>{/if}</div></div>
      <div class="sc">{num(Math.floor(l.v))}</div>
    </div>
    {#if board.mine && i === Math.min(2, board.lanes.length - 1)}<div id="mine"><MyCard /></div>{/if}
  {/each}
</div>
<div id="awards">
  {#if ON_GROUPS && won.twins}<div><h2>{B.twins}</h2>{won.twins.who.map(p => `${p.name} (${p.village})`).join(" + ")}<small>{num(won.twins.same)}{B.twinsSame}</small></div>{/if}
  {#if ON_GROUPS && won.cup}<div><h2>{B.cup}</h2>{won.cup.village}<small>{B.average[0]}{num(won.cup.avg)}{B.average[1]}{num(won.cup.n)}{B.average[2]}</small></div>{/if}
</div>
<div class="center"><button class="big alt" id="back" hidden={!board.over} onclick={demoBack}>{W.common.again}</button></div>
