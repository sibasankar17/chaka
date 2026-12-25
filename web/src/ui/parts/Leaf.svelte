<!-- The story of the question on show, always in its place: first an invitation, then the words. A question without a story keeps the place, quietly. -->
<script lang="ts">
  import { W, quiz } from "../../facts";
  import { round } from "../../game/state.svelte";
  import { hasStory, held, story, tapLeaf, telling } from "../../game/story.svelte";
  import { calm } from "../../services/env";
  import { artUrl } from "../../services/library.svelte";
  import { settings } from "../../services/settings.svelte";
  import { narrator } from "../../services/voice.svelte";

  const on = $derived(story.of >= 0), has = $derived(hasStory(round.cur)), art = $derived(ON_PICTURES ? quiz.pictures?.story[round.cur] : undefined);
  /** No voice, or all sound off: the story is there to be read. */
  const silent = $derived(!settings.voice || settings.muted);
  const text = $derived(on ? quiz.questions[story.of].story! : !has ? "" : held(round.cur) ? W.twice.after : silent ? W.play.read : W.play.hear);
  let words: HTMLElement, more = $state(false), rolled = false;
  const look = () => { more = words.scrollHeight - words.clientHeight - words.scrollTop > 12; };
  $effect(() => { void text; words.scrollTop = 0; look(); });
  $effect(() => { if (story.of >= 0) rolled = false; });
  /** A long story scrolls line by line with the voice, unless a finger has scrolled it. */
  $effect(() => {
    if (!ON_VOICES) return; const p = narrator.player;
    const along = () => {
      if (rolled || !telling() || !p.duration) return;
      const l = parseFloat(getComputedStyle(words).lineHeight), y = Math.round((words.scrollHeight - words.clientHeight) * Math.min(1, Math.max(0, (p.currentTime / p.duration - .25) / .6)) / l) * l;
      if (Math.abs(y - words.scrollTop) > l / 2) words.scrollTo({ top: y, behavior: calm ? "auto" : "smooth" });
    };
    p.addEventListener("timeupdate", along); return () => p.removeEventListener("timeupdate", along);
  });
</script>

<!-- the button inside does the same for a keyboard -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="leaf" class={{ on, read: silent, now: telling(), call: story.call, bye: story.bye, more, none: !has }} onclick={tapLeaf}>
  <div id="leafart" aria-hidden="true" style:background-image={art && `url("${artUrl(art)}")`}></div>
  <button id="hint" aria-label={W.play.story} hidden={!has}><svg viewBox="0 0 18 18" aria-hidden="true"><path class="play" d="M5 2.500v13l11-6.500z" /><path class="stop" d="M4 3h3.500v12H4zM10.500 3H14v12h-3.500z" /><path class="page" d="M3 4h12v2H3zM3 8h12v2H3zM3 12h8v2H3z" /></svg></button>
  <p id="storyt" role="region" aria-label={W.play.story} bind:this={words} onscroll={look} onpointerdown={() => { rolled = true; }}>{text}</p>
</div>
