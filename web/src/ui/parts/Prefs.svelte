<!-- The one place for everything that can be switched. -->
<script lang="ts">
  import { W } from "../../facts";
  import { ui } from "../../game/state.svelte";
  import { hush, speak, stockLine, story, tell } from "../../game/story.svelte";
  import { mute } from "../../services/audio";
  import { SPEAKERS, library } from "../../services/library.svelte";
  import { screen } from "../../services/screen.svelte";
  import { settings } from "../../services/settings.svelte";
  import type { Voice } from "../../../../engine/quiz";

  const voices: (Voice | "")[] = [...SPEAKERS, ""]; let shut: HTMLButtonElement;
  const close = () => { ui.prefs = false; };
  $effect(() => { if (ui.prefs) shut.focus({ preventScroll: true }); });
  /** A voice that is chosen speaks at once. */
  function choose(v: Voice | "") { settings.voice = v; hush(); if (v && !settings.muted) { if (story.of >= 0) tell(); else void speak("a2"); } void library.stock(); }
</script>

<svelte:window onkeydown={e => { if (e.key === "Escape" && ui.prefs) close(); }} />
<!-- Escape and the button close it for a keyboard -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
<div id="prefs" role="dialog" aria-modal="true" aria-labelledby="prefst" hidden={!ui.prefs} onclick={e => { if (e.target === e.currentTarget) close(); }}><div>
  <h2><span id="prefst">{W.prefs.title}</span><button id="prefsx" aria-label={W.common.close} bind:this={shut} onclick={close}>✕</button></h2>
  {#if ON_VOICES}<div class="vs">{W.prefs.voice}<div style:--n={voices.length}>{#each voices as v}<button data-voice={v} aria-pressed={settings.voice === v} onclick={() => choose(v)}>{v ? W.prefs[v] : W.prefs.text}</button>{/each}</div></div>{/if}
  {#if ON_STORIES}<button class="sw" id="auto" role="switch" aria-checked={!!settings.auto} onclick={() => { settings.auto = !settings.auto; }}>{W.prefs.auto}</button>{/if}
  <button class="sw" id="mute" role="switch" aria-checked={!settings.muted} onclick={() => { mute(!settings.muted); if (settings.muted) hush(); }}>{W.prefs.sound}</button>
  <button class="sw" id="awake" role="switch" aria-checked={settings.awake} hidden={!screen.canStay} onclick={() => { settings.awake = !settings.awake; void screen.stay(); }}>{W.prefs.awake}</button>
  <button class="sw" id="full" role="switch" aria-checked={screen.full} hidden={!screen.canFill} onclick={() => { const on = !screen.full; settings.full = on; void screen.fill(on); }}>{W.prefs.full}</button>
  {#if ON_VOICES}<p id="stock">{stockLine(library.share)}</p>{/if}
</div></div>
