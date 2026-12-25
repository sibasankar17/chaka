<!-- While people play: which group is ahead, what gives points, and who has just finished. -->
<script lang="ts">
  import { POINTS } from "../../../../engine/rules";
  import { W, num } from "../../facts";
  import { board, sunView } from "../../game/board.svelte";
  import { event } from "../../game/event.svelte";
  import { at } from "../../game/state.svelte";
  import { ONLINE } from "../../services/env";
  import { Sign } from "../slots";

  const B = W.event.board, v = $derived(event.view), most = $derived(v?.villages[0]?.n || 1), open = $derived(at("board") && board.part === "live");
  // the bars grow from nothing each time the page is opened
  let grown = $state(false);
  $effect(() => { if (!open) return; let t = requestAnimationFrame(() => { t = requestAnimationFrame(() => { grown = true; }); }); return () => { cancelAnimationFrame(t); grown = false; }; });
</script>

{#if ON_GROUPS}
  <h1>{B.leading}</h1>
  <ul class="villages" id="villages">
    {#each v?.villages ?? [] as { v: name, n } (name)}{const p = $derived(grown ? n / most : 0)}<li><span>{name}</span><div class="rope"><i style:--p={p}></i><Sign turned={p * 540} /><b>{num(n)}</b></div></li>
    {:else}<li class="none">{B.first}</li>{/each}
  </ul>
{:else}<h1>{W.event.nav.place} · {num(v?.count ?? 0)}</h1>{/if}
<div class="how" aria-label={B.points} style:--n={ON_SUNWHEEL ? 3 : 2}>
  <span><b>+{num(1)}</b>{B.built}</span><span><b>+{num(1)}</b>{B.rightAnswer}</span>{#if ON_SUNWHEEL}<span><b>+{num(POINTS.sun)}</b>{W.sun.points}</span><p>{W.sun.how}</p>{/if}<p>{B.end}</p>
</div>
<div class="fresh" id="fresh">{#each v?.recent ?? [] as w}<span>{w.name}</span>{/each}</div>
{#if ON_SUNWHEEL && !ONLINE}<div class="center"><button class="big" id="tosun" onclick={sunView}>{W.sun.title}</button></div>{/if}
