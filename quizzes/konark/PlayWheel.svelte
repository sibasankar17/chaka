<!-- The big wheel of the question screen: it turns by a finger, its numbers and letters can be tapped, and its middle brings a new question. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Letter } from "../../engine/rules";
  import { N, STEP, W, num } from "../../web/src/facts";
  import type { BoardProps } from "../../web/src/own";
  import { calm } from "../../web/src/services/env";
  import { turned } from "./finger";
  import { sounds } from "./sounds";
  import { spinTo, spokeOnTop, stoneEase, turnTo } from "./turning";
  import Wheel from "./Wheel.svelte";

  let { answers, heard, now, locked, told, call, whole, live, pick, any, passing, stopped, free }: BoardProps = $props();
  const count = $derived(`${num(answers.filter(a => a !== null).length)}/${num(N)}`), fresh = Math.min(38, 400 / [...W.play.fresh].length);

  /** `loose`: turned by a finger or by itself, so it does not follow slowly. */
  let rot = $state(-untrack(() => now) * STEP), loose = $state(true), held = $state(false), spinning = false, near = untrack(() => now);
  // the question on show has its spoke on top: it comes there by the shortest way
  $effect(() => { void whole; const q = now, still = locked; untrack(() => { if (spinning || loose && !still && q === near) return; loose = false; near = q; rot = turnTo(rot, q, N); }); });
  const put = (r: number) => { loose = true; rot = r; const n = spokeOnTop(r, N); if (n === near) return; near = n; sounds.knock(0, .35); passing(n); };
  const hand = turned({
    box: el => el.firstElementChild!, by: d => put(rot + d), free: () => !locked, may: () => free(), taken: () => locked || !loose, held: on => { held = on; }, most: .45, least: .04, end: .03, keep: .9978,
    rest: () => { loose = false; if (whole) return; rot = turnTo(rot, near, N); stopped(near); },
  });
  /** The middle turns it to a question: slow to start, slow to stop. */
  export function bring(q: number) {
    const D = calm ? 0 : 3800, from = rot, to = spinTo(from, q, N), t0 = performance.now(); let tick = Math.round(from / STEP); spinning = loose = true;
    return new Promise<void>(done => {
      const step = (now: number) => {
        const t = D ? Math.min(1, Math.max(0, (now - t0) / D)) : 1, a = from + (to - from) * stoneEase(t), b = Math.round(a / STEP);
        rot = a; if (b !== tick) { tick = b; sounds.knock(0, .3); }
        if (t < 1) { requestAnimationFrame(step); return; }
        rot = to; near = q; spinning = false; done();
      };
      step(t0);
    });
  }
  const taps = (el: SVGGElement) => {
    const tap = (e: Event) => {
      const t = e.target as Element, q = t.closest<SVGGElement>(".spoke")?.dataset.q, a = t.getAttribute("data-a");
      if (q !== undefined) pick(+q, a === null ? undefined : +a as Letter);
    };
    el.addEventListener("click", tap); return () => el.removeEventListener("click", tap);
  };
  /** Every few seconds the arrows round the middle turn once, and then rest: a phone battery must last the quiz. */
  let wink = $state(false);
  $effect(() => { const t = setInterval(() => { if (calm || document.hidden || !live || locked || call) return; wink = true; setTimeout(() => { wink = false; }, 1650); }, 9000); return () => clearInterval(t); });
</script>

<div class={["rise", { wink, call, told, held }]} id="wheelbox" {@attach hand}>
  <svg viewBox="-500 -500 1000 1000" role="group" aria-label={W.play.board}>
    <g class="spin" id="spin" style:transform="rotate({rot}deg)" style:transition={loose ? "none" : undefined} {@attach taps}><Wheel {answers} {now} lamps={heard} /></g>
    <text id="hub" text-anchor="middle" y="17" font-size="50" font-weight="800" fill="var(--lit)">{count}</text>
    <g id="hubgo" role="button" tabindex="0" aria-label={W.play.any} onclick={any} onkeydown={e => { if (e.key === "Enter") any(); }}>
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
