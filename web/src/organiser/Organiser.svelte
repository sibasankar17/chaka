<script lang="ts">
  import { quiz } from "../facts";
  import { T, Up, line } from "./desk.svelte";
  import Edit from "./Edit.svelte";
  import Places from "./Places.svelte";
  import Run from "./Run.svelte";
  import Steps from "./Steps.svelte";
  import Entries from "./Entries.svelte";

  const STATE = { waiting: "Not open yet", open: "Open: people can join", closed: "Closed: nobody can begin", revealed: "Winners are showing" };
  const TABS = [["run", "Run"], ...(ON_GROUPS ? [["places", "Villages"]] : []), ["entries", Up(T.many)], ["more", "Steps"]];
  let tab = $state("run"), code = $state(""), busy = $state(false);
  const d = $derived(line.data);
  const facts = $derived(d ? [[d.count, T.many], [d.screens, "phones"], [d.lobby, "in the lobby"], ...(ON_DRAW ? [[d.spins.length, "drawn"]] : [])] : []);

  /** The sixth digit sends it by itself. The field is empty again afterwards, because a code works only once. */
  async function enter() { if (busy || code.length < 6) return; busy = true; await line.signIn(code); busy = false; code = ""; }
  function typed(e: Event & { currentTarget: HTMLInputElement }) { code = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6); void enter(); }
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
    <form class="card" id="login" onsubmit={e => { e.preventDefault(); void enter(); }}><label for="code">Code from your authenticator app</label>
      <input id="code" inputmode="numeric" autocomplete="one-time-code" placeholder="6 digits" required readonly={busy} value={code} oninput={typed}>
      <p>It is sent by itself with the sixth digit. This browser then stays signed in for 14 days.</p></form>
  {:else if !d}
    <div class="card" id="wait"><p>{line.lost ? "No connection to the quiz server. It is tried again and again." : "Looking for the quiz server…"}</p></div>
  {/if}
  {#if d}
    <div id="desk">
      <div id="top"><p class="now" id="now">{STATE[d.state]}{line.lost ? " · no signal" : ""}</p>
        <div id="facts" style:grid-template-columns="repeat({facts.length},1fr)">{#each facts as [n, what] (what)}<span><b>{n}</b>{what}</span>{/each}</div></div>
      <section data-tab="run" hidden={tab !== "run"}><Run {d} /></section>
      {#if ON_GROUPS}<section data-tab="places" hidden={tab !== "places"}><Places {d} /></section>{/if}
      <section data-tab="entries" hidden={tab !== "entries"}><Entries {d} /></section>
      <section data-tab="more" hidden={tab !== "more"}><Steps /></section>
      <div id="tabs" role="tablist" style:grid-template-columns="repeat({TABS.length},1fr)">
        {#each TABS as [id, name] (id)}<button role="tab" data-to={id} aria-selected={tab === id} onclick={() => to(id)}>{name}</button>{/each}</div>
      <Edit {d} />
    </div>
  {/if}
</main>
