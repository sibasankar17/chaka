<!-- The winners' page: villages while people play, then the Sun wheel, then the race. -->
<script lang="ts">
  import { LETTERS, letterOf } from "../../../../engine/rules";
  import "../styles/sun.css";
  import { W, letter, num } from "../../facts";
  import { board, marked, spins } from "../../game/board.svelte";
  import { event } from "../../game/event.svelte";
  import { at } from "../../game/state.svelte";
  import Mini from "../parts/Mini.svelte";
  import Wheel from "../parts/Wheel.svelte";
  import Points from "./Points.svelte";

  const B = W.event.board, v = $derived(event.view), s = $derived(ON_SUNWHEEL ? spins()[board.drawn - 1] : undefined);
</script>

<section class="view" id="board" hidden={!at("board")}>
  <div id="live" hidden={board.part !== "live"}>
    <h1>{B.leading}</h1>
    <ul class="villages" id="villages">{#each v?.villages ?? [] as { v: name, n } (name)}<li><span>{name}</span><div class="rope"><i style:--p={n / (v!.villages[0]?.n || 1)}></i><Mini /><b>{num(n)}</b></div></li>{:else}<li>{B.first}</li>{/each}</ul>
  </div>
  {#if ON_SUNWHEEL}<div id="sunny" hidden={board.part !== "sun"}>
    <h1>{W.sun.title}</h1>
    <div class="sunbox"><i></i><div id="sunwheel" style:transform="rotate({board.rot}deg)">{#if board.part === "sun"}<svg viewBox="-500 -500 1000 1000" aria-hidden="true"><Wheel answers={marked(board.drawn)} now={s?.q ?? -1} /></svg>{/if}</div></div>
    <div id="sunsay" role="status">{#if !board.telling}…{:else if s}<b>{W.sun.landed[0]}{num(s.q + 1)}{W.sun.landed[1]}{letter(letterOf(s.a) ?? LETTERS[0])}</b>{:else}{W.sun.wait}{/if}</div>
  </div>{/if}
  <div id="race" hidden={board.part !== "race"}>
    <h1 id="racetitle">{board.over ? `${board.lanes.filter(l => l.p.rank === 1).map(l => l.p.name).join(" · ")} ${B.won}` : B.race}</h1>
    <div id="lanes">{#each board.lanes as l (l.p.id)}<div class={["lane", board.over && `r${l.p.rank}`, { stopped: l.stopped }]}><div class="rk">{board.over ? num(l.p.rank) : ""}</div><div><div class="nm">{l.p.name}<small>{l.p.village}</small></div><div class="track">{#if board.over}<Points of={l.p} />{/if}</div></div><div class="sc">{num(Math.floor(l.v))}</div></div>{/each}</div>
  </div>
</section>
