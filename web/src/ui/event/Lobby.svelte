<!-- Before and between games: who plays, the start, and who is here already. -->
<script lang="ts">
  import { isEmpty } from "../../../../engine/round";
  import { N, W, fill, num } from "../../facts";
  import { canPlay, clock, countdown, event, myWheels, newTag, person, play, setPerson, waiting } from "../../game/event.svelte";
  import { show } from "../../game/flow.svelte";
  import { at, round } from "../../game/state.svelte";
  import { ONLINE } from "../../services/env";
  import { sounds } from "../../services/sound";

  const L = W.event.lobby, F = W.event.form, open = $derived(canPlay()), stage = $derived(open ? "open" : event.view?.state ?? "waiting"), wait = $derived(stage === "waiting");
  const me = $derived(person.now), asks = $derived(!me.name && (wait || open)), left = $derived(countdown()), here = $derived(waiting());
  let name = $state(newTag()), village = $state(person.now.village);
  function join(e: Event) { e.preventDefault(); if (!name.trim() || ON_GROUPS && !village.trim()) return; setPerson(name.trim(), village.trim()); sounds.bell(0, .16); if (canPlay()) { sounds.call(.1); play(); } }
  function change() { name = me.name; setPerson("", me.village); }
</script>

<section class="view" id="lobby" hidden={!at("lobby")}>
  <h1 id="lobh">{asks ? ONLINE && myWheels().length ? L.another : ON_GROUPS ? L.which : F.whose : wait ? L.ready : open ? L.come : stage === "closed" ? L.closed : L.results}</h1>
  <div id="cd" role="timer" class={{ last: left !== null && left <= 10000 }} hidden={left === null}><small>{L.until}</small><b id="cdt">{left === null ? "" : left <= 10000 ? num(Math.ceil(left / 1000)) : clock.left(left)}</b></div>
  <p id="lobsay" role="status">{asks ? fill(L.sayForm, N) : wait ? L.sayWait : stage === "closed" ? ON_SUNWHEEL ? W.sun.lobby : L.sayClosed : ""}</p>
  <form id="lobform" autocomplete="off" hidden={!asks} onsubmit={join}>
    {#if ON_GROUPS}<label>{F.group}<input id="lvill" maxlength="40" required bind:value={village}></label>{/if}
    <label>{F.tag}<input id="lname" maxlength="40" required bind:value={name}></label>
    <p id="lobnote">{F.seen}</p>
    <div class="center"><button class="big" id="lobjoin">{open ? L.start : L.join}</button></div>
  </form>
  <div id="lobme" hidden={!me.name || !(wait || open)}><span><span id="lobname">{me.name}</span><small id="lobvill">{me.village}</small></span><button class="ghost" id="lobedit" onclick={change}>{W.common.change}</button></div>
  <div class="center"><button class="big" id="startbtn" hidden={!open || !me.name} onclick={() => { sounds.call(0); play(); }}>{isEmpty(round) ? L.start : L.resume}</button><button class="big" id="lobboard" hidden={wait || open} onclick={() => show("board")}>{L.board}</button></div>
  <p id="lobcount" hidden={!here.n || asks}><b id="lobn">{num(here.n)}</b>{L.lit}</p>
</section>
