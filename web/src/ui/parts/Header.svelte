<!-- One line at the top: where we are, or what the game has to say. It never changes its height. -->
<script lang="ts">
  import { W, quiz } from "../../facts";
  import { home } from "../../game/flow.svelte";
  import { line } from "../../game/say.svelte";
  import { ui } from "../../game/state.svelte";
  import { telling } from "../../game/story.svelte";
  import { calm } from "../../services/env";
  import { settings } from "../../services/settings.svelte";

  const [big, small] = quiz.header; let said: HTMLElement, gear: HTMLButtonElement, wink = $state(false), opened = false;
  $effect(() => { if (line.no && !calm) said.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); });
  // the two knobs slide now and then: here things can be set. Often until it has been opened once, then seldom, never during a story
  $effect(() => {
    let n = 0; const t = setInterval(() => { n++; if (calm || document.hidden || ui.gate || ui.prefs || ui.roll || telling() || settings.found && n % 3) return; wink = true; setTimeout(() => { wink = false; }, 1750); }, 7000);
    return () => clearInterval(t);
  });
  $effect(() => { if (ui.prefs) opened = true; else if (opened) { opened = false; gear.focus({ preventScroll: true }); } });
</script>

<header class={{ saying: !!line.text }} inert={ui.gate || ui.prefs}>
  <button id="home" aria-label={W.common.home} onclick={home}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 11.500L12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-5.500h4V20" /></svg></button>
  <!-- the same as the button beside it -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div id="title" onclick={home}>{big}{#if small}<small>{small}</small>{/if}</div>
  <p id="say" role="status" class={{ much: line.text.length > 58 }} hidden={!line.text} bind:this={said}>{line.text}</p>
  <button id="gear" class={{ wink, new: !settings.found }} aria-label={W.common.settings} aria-haspopup="dialog" bind:this={gear} onclick={() => { settings.found = true; ui.prefs = true; }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 17h18" /><circle cx="15" cy="7" r="3" /><circle cx="9" cy="17" r="3" /></svg></button>
</header>
