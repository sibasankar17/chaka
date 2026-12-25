<!-- The big wheel of the question screen: it turns by a finger, its numbers and letters can be tapped, and its middle brings a new question. -->
<script lang="ts">
  import { N, W, num } from "../../facts";
  import type { Letter } from "../../../../engine/rules";
  import { done, letGo, luck, play, tapSpoke, turnBy, wink } from "../../game/play.svelte";
  import { round, wheel } from "../../game/state.svelte";
  import { listening, telling } from "../../game/story.svelte";
  import { turned } from "./turn";
  import Wheel from "./Wheel.svelte";

  const count = $derived(`${num(done())}/${num(N)}`), fresh = Math.min(38, 400 / [...W.play.fresh].length);
  const hand = turned({
    box: el => el.firstElementChild!, by: turnBy, rest: letGo, free: () => !play.lock, may: () => !listening(), taken: () => play.lock || !wheel.loose,
    held: on => { wheel.held = on; }, most: .45, least: .04, end: .03, keep: .9978,
  });
  const taps = (el: SVGGElement) => {
    const tap = (e: Event) => {
      const t = e.target as Element, q = t.closest<SVGGElement>(".spoke")?.dataset.q, a = t.getAttribute("data-a");
      if (q !== undefined) tapSpoke(+q, a === null ? null : +a as Letter);
    };
    el.addEventListener("click", tap); return () => el.removeEventListener("click", tap);
  };
</script>

<div class={["rise", { wink: wink.on, call: play.call, told: telling(), held: wheel.held }]} id="wheelbox" {@attach hand}>
  <svg viewBox="-500 -500 1000 1000" role="group" aria-label={W.play.wheel}>
    <g class="spin" id="spin" style:transform="rotate({wheel.rot}deg)" style:transition={wheel.loose ? "none" : undefined} {@attach taps}><Wheel answers={round.answers} now={round.cur} lamps={round.heard} /></g>
    <text id="hub" text-anchor="middle" y="17" font-size="50" font-weight="800" fill="var(--lit)">{count}</text>
    <g id="hubgo" role="button" tabindex="0" aria-label={W.play.spin} onclick={luck} onkeydown={e => { if (e.key === "Enter") luck(); }}>
      <circle r="142" fill="var(--ink)" /><circle r="133" fill="var(--A)" />
      <text id="hubn" text-anchor="middle" y="-72" font-size="47" font-weight="800" fill="var(--ink)">{count}</text>
      <text text-anchor="middle" y="-32" font-size={fresh} font-weight="700" fill="var(--ink)">{W.play.fresh}</text>
    </g>
  </svg>
  <div id="hubfx"><i></i><i></i><i></i>
    <svg id="hubarr" viewBox="-175 -175 350 350" aria-hidden="true">{#each [0, 120, 240] as d}<path d="M-52 -147A156 156 0 0 1 52 -147M41 -162L54 -146L34 -140" transform="rotate({d})" />{/each}</svg>
    <svg id="tapper" viewBox="40 -300 250 230" aria-hidden="true"><g transform="translate(84 -92) rotate(217)"><path d="M-15 14a15 15 0 0 1 30 0V72q14-10 26 2 16-8 24 6 16-2 16 16v36q0 46-46 46H12q-24 0-36-24l-27-42q-7-14 6-21 13-5 30 16z" /></g></svg>
  </div>
</div>
