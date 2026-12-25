<script lang="ts">
  import { quiz } from "../facts";
  import { line } from "./desk.svelte";
  import Edit from "./Edit.svelte";
  import Places from "./Places.svelte";
  import Run from "./Run.svelte";
  import Steps from "./Steps.svelte";
  import Wheels from "./Wheels.svelte";

  const STATE = { waiting: "Not open yet", open: "Open: people can join", closed: "Closed: nobody can begin", revealed: "Winners are showing" };
  const TABS = [["run", "Run"], ...(ON_GROUPS ? [["places", "Villages"]] : []), ["wheels", "Wheels"], ["more", "Steps"]];
  let tab = $state("run"), pin = $state("");
  const d = $derived(line.data);
  const facts = $derived(d ? [[d.count, "wheels"], [d.screens, "phones"], [d.lobby, "in the lobby"], ...(ON_SUNWHEEL ? [[d.spins.length, "Sun spins"]] : [])] : []);

  async function enter(e: SubmitEvent) { e.preventDefault(); if (await line.signIn(pin.trim())) pin = ""; }
  function to(t: string) { tab = t; scrollTo(0, 0); }

  // the screen stays on while the organiser is at work
  let lamp: WakeLockSentinel | null = null;
  async function awake() {
    if (!line.data || document.hidden || lamp || !navigator.wakeLock) return;
    try { const l = lamp = await navigator.wakeLock.request("screen"); l.addEventListener("release", () => { lamp = null; }); } catch { lamp = null; }
  }
</script>

<svelte:window onpointerup={awake} />
<main>
  <h1 id="title" hidden={!!d}>{quiz.title} · Organiser</h1>
  <p id="msg" role="status" hidden={!line.message}><button type="button" onclick={() => line.say("")}>{line.message}</button></p>
  {#if !line.pass}
    <form class="card" id="login" onsubmit={enter}><label for="pin">Organiser PIN</label>
      <div class="row"><input id="pin" type="password" autocomplete="current-password" required bind:value={pin}><button class="go">Enter</button></div>
      <p>This browser then stays signed in for 14 days.</p></form>
  {:else if !d}
    <div class="card" id="wait"><p>{line.lost ? "No connection to the quiz server. It is tried again and again." : "Looking for the quiz server…"}</p></div>
  {/if}
  {#if d}
    <div id="desk">
      <div id="top"><p class="now" id="now">{STATE[d.state]}{line.lost ? " · no signal" : ""}</p>
        <div id="facts" style:grid-template-columns="repeat({facts.length},1fr)">{#each facts as [n, what] (what)}<span><b>{n}</b>{what}</span>{/each}</div></div>
      <section data-tab="run" hidden={tab !== "run"}><Run {d} /></section>
      {#if ON_GROUPS}<section data-tab="places" hidden={tab !== "places"}><Places {d} /></section>{/if}
      <section data-tab="wheels" hidden={tab !== "wheels"}><Wheels {d} /></section>
      <section data-tab="more" hidden={tab !== "more"}><Steps /></section>
      <div id="tabs" role="tablist" style:grid-template-columns="repeat({TABS.length},1fr)">
        {#each TABS as [id, name] (id)}<button role="tab" data-to={id} aria-selected={tab === id} onclick={() => to(id)}>{name}</button>{/each}</div>
      <Edit {d} />
    </div>
  {/if}
</main>
