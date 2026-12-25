<!-- One's own wheel, looked at again. Turned by a finger it runs on for a while, and the spoke that stops on top rings; a tap on a spoke brings its question. -->
<script lang="ts">
  import { N, STEP } from "../../web/src/facts";
  import type { ReviewProps } from "../../web/src/own";
  import { turned } from "./finger";
  import { sounds } from "./sounds";
  import Wheel from "./Wheel.svelte";

  let { answers, marks, label, pick }: ReviewProps = $props(); let rot = $state(0), near = 0;
  const put = (r: number) => { rot = r; const n = Math.round(-r / STEP); if (n !== near) { near = n; sounds.knock(0, .3); } }, spoke = (n: number) => (n % N + N) % N;
  const hand = turned({
    box: el => el, by: d => put(rot + d), most: .6, least: .03, end: .02, keep: .9985, tap: a => pick(spoke(Math.round((a + 90 - rot) / STEP))),
    rest: animate => {
      const from = rot, to = -near * STEP, t0 = performance.now();
      animate(now => { const t = Math.min(1, Math.max(0, (now - t0) / 420)); put(from + (to - from) * (1 - (1 - t) * (1 - t))); if (t < 1) return true; sounds.note(sounds.tune[spoke(near) % sounds.tune.length], 0, .45); return false; });
    },
  });
</script>

<div id="ownwheel" style:--r="{rot}deg" {@attach hand}><svg viewBox="-500 -500 1000 1000" role="img" aria-label={label}><Wheel {answers} lamps={marks} /></svg></div>
