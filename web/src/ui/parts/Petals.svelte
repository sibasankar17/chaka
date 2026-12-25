<!-- A shower of petals over the page, each time `ui.petals` goes up. Their colours: --petals in the theme. -->
<script lang="ts">
  import { calm } from "../../services/env";
  import { ui } from "../../game/state.svelte";

  let sky: HTMLCanvasElement, falling = $state(false), no = 0;
  $effect(() => { if (ui.petals) fall(); });
  function fall() {
    if (calm) return; const x = sky.getContext("2d")!, w = innerWidth, h = innerHeight, my = ++no; falling = true; sky.width = w; sky.height = h;
    const colours = getComputedStyle(document.documentElement).getPropertyValue("--petals").split(",").map(c => c.trim());
    const all = Array.from({ length: 110 }, () => ({ x: Math.random() * w, y: -Math.random() * h * .9 - 20, r: 6 + Math.random() * 9, v: 2 + Math.random() * 3, a: Math.random() * 6, s: Math.random() * .1 - .05, c: colours[Math.floor(Math.random() * colours.length)] }));
    const t0 = performance.now();
    const step = (t: number) => {
      if (my !== no) return; x.clearRect(0, 0, w, h);
      for (const p of all) { p.y += p.v; p.a += p.s; p.x += Math.sin(p.a) * .9; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.beginPath(); x.ellipse(0, 0, p.r, p.r * .55, 0, 0, 7); x.fill(); x.restore(); }
      if (t - t0 < 6500) requestAnimationFrame(step); else falling = false;
    };
    step(t0);
  }
</script>

<canvas id="petals" hidden={!falling} bind:this={sky}></canvas>
