<!-- The Sun Temple that all wheels build together, seen by everybody: it never shows anybody's answers. Three layers: the sun, the painted
     temple, and everything that moves. It opens on the side with the player's own wheel; a tap turns to the other side. -->
<script lang="ts">
  import type { Joined } from "../../engine/protocol";
  import { num } from "../../web/src/facts";
  import { demoAdd, event, place, queue, sent } from "../../web/src/game/event.svelte";
  import { petals } from "../../web/src/game/state.svelte";
  import type { PlaceProps } from "../../web/src/own";
  import { ONLINE, calm } from "../../web/src/services/env";
  import { artUrl } from "../../web/src/services/library.svelte";
  import { MEN, PLAIN_TEMPLE, SCENE, SIDE, SKY, SLOT, SUN, TEMPLE, TIER } from "./drawings";
  import { sounds } from "./sounds";
  import { KONARK } from "./words";

  let { hidden }: PlaceProps = $props();
  let section: HTMLElement, look: HTMLElement, painting: HTMLCanvasElement, scene: SVGSVGElement, men: SVGGElement;
  let count = $state(0), side = $state(0), painted = $state(false), working = $state(false);
  /** `on`: wheels in their place on this side; `at`: where the masons stand. */
  let on = $state(0), at = $state(0), last = $state(0);
  /** The wheel that rolls in, and the name that goes with it. */
  let rolling = $state<{ name: string; x: number; y: number; turned: number; low: number; there: boolean } | null>(null);
  let pin = -1;                                     // a side kept on show, the player's own or one they tapped to, until the next wheel arrives
  const waiting: Joined[] = [], sideOf = (n: number) => Math.floor((n - 1) / SIDE), lastSide = () => Math.max(0, Math.ceil(count / SIDE) - 1);
  const own = $derived(sent.now.filter(m => m.place > 0 && m.place <= count)), newest = $derived(own.at(-1)), garlands = $derived(own.filter(m => sideOf(m.place) === side));
  const spot = (i: number) => `translate(${SLOT(i % SIDE)} ${446 + TIER(i % SIDE)})`;

  function settle() { last = lastSide(); side = pin >= 0 && pin <= last ? pin : last; arrange(); }
  function arrange() { last = lastSide(); on = Math.min(SIDE, Math.max(0, count - side * SIDE)); at = Math.min(SIDE - 1, on); }
  /** The number of wheels as the server says it, without those that are still to roll in. */
  function recount(without = 0) { if (event.view) { count = Math.max(0, event.view.count - without); settle(); } }
  function arrive(w: Joined) { waiting.push(w); work(); }
  function work() {
    const w = working ? undefined : waiting.shift(); if (!w) return; working = true; const D = calm ? 1 : waiting.length > 2 ? 700 : 2200; pin = -1;
    if (side !== Math.floor(count / SIDE)) { side = Math.floor(count / SIDE); arrange(); }
    const k0 = count - side * SIDE, end = SLOT(k0), dy = TIER(k0), t0 = performance.now(); rolling = { name: w.name, x: -50, y: 481 + dy, turned: 0, low: 548 + dy, there: false };
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / D)), x = -50 + (end + 50) * (1 - (1 - k) * (1 - k)); if (!rolling) return;
      rolling.x = x; rolling.y = dy + (k < .82 ? 481 : 481 - 35 * (k - .82) / .18); rolling.turned = (x - end) / 40 * 57.3; if (k < 1) { requestAnimationFrame(step); return; }
      count++; on = count - side * SIDE; rolling.there = true;
      men.classList.remove("hit"); void men.getBoundingClientRect(); men.classList.add("hit"); for (const t of [0, .2, .4]) sounds.chisel(t);
      if (on === SIDE) { sounds.bell(.6); sounds.call(.9); petals(); }
      setTimeout(() => { rolling = null; arrange(); working = false; if (waiting.length) work(); else if (event.view && count !== event.view.count) recount(); }, calm ? 1 : waiting.length > 2 ? 150 : 750);
    };
    step(t0);
  }
  place.arrive = arrive; place.settle = () => { if (!working && !waiting.length && !queue.length) recount(); };
  // opened: the side with the player's own wheel. Wheels just sent from here roll in now
  $effect(() => {
    if (hidden) return; queueMicrotask(() => {
      if (!working && !waiting.length) { recount(queue.length); pin = newest ? sideOf(newest.place) : -1; settle(); }
      queue.splice(0).forEach((w, i) => setTimeout(() => arrive(w), 600 + i * 500));
    });
  });
  function turn() { const l = lastSide(); if (working || !l) return; pin = (side + 1) % (l + 1); settle(); }
  /** The name stays inside the picture. */
  const inside = (_name: string, place: number) => (el: SVGTextElement) => {
    el.removeAttribute("textLength"); let w = el.getComputedTextLength(); if (w > 580) el.setAttribute("textLength", String(w = 580));
    const x = SLOT((place - 1) % SIDE); el.setAttribute("x", String(Math.max(8 + w / 2, Math.min(592 - w / 2, x)) - x));
  };

  /** The painted temple is kept as one picture for each size of screen: its stone grain and soft edges are worked out once, never while a wheel rolls. */
  let size = "";
  function paint() {
    const w = look.clientWidth, h = look.clientHeight, H = section.clientHeight, key = [w, h, H].join(); if (!w || !h || size === key) return; size = key;
    const s = Math.min(w / 600, h / 706), d = Math.min(devicePixelRatio || 1, 3), i = new Image();
    i.onload = () => { if (size !== key) return; painting.width = w * d; painting.height = H * d; painting.style.height = H + "px"; painting.getContext("2d")!.drawImage(i, 0, 0, painting.width, painting.height); painted = true; };
    i.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * d}" height="${H * d}" viewBox="${300 - w / 2 / s} ${706 - H / s} ${w / s} ${H / s}">${TEMPLE}</svg>`);
  }
  $effect(() => { const o = new ResizeObserver(paint); o.observe(look); return () => o.disconnect(); });
  /** The real carving of the wheels, as one small picture. */
  $effect(() => { void (async () => {
    try {
      const [rim, broad, thin] = await Promise.all(["rim", "broad", "thin"].map(n => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = artUrl(n); }))), c = document.createElement("canvas"), x = c.getContext("2d")!;
      c.width = c.height = 256; x.scale(.256, .256); x.translate(500, 500); x.fillStyle = "#30120f"; x.beginPath(); x.arc(0, 0, 450, 0, 7); x.fill();
      for (let i = 0; i < 16; i++) { if (i % 2) x.drawImage(thin, -19, -446, 38, 330); else x.drawImage(broad, -76, -446, 152, 330); x.rotate(Math.PI / 8); } x.drawImage(rim, -500, -500, 1000, 1000);
      c.toBlob(b => { const plain = scene.querySelector("#kwa"); if (b && plain) plain.innerHTML = `<image href="${URL.createObjectURL(b)}" x="-500" y="-500" width="1000" height="1000"/>`; });
    } catch { /* the plain drawing stays */ }
  })(); });
</script>

<section class="view" id="konark" {hidden} bind:this={section}>
  <h1>{KONARK.title}</h1>
  <p class="count" aria-live="polite"><span id="cnt0" hidden={count > 0}>{KONARK.none}</span><span id="cntn" hidden={!count}>{KONARK.count[0]}<b id="count">{num(count)}</b>{KONARK.count[1]}</span></p>
  <!-- only another view of the same; the number above says it all -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div id="look" bind:this={look} onclick={turn}>
    <svg id="ksky" viewBox="0 0 600 706" preserveAspectRatio="xMidYMax meet" aria-hidden="true">{@html SKY}<g id="sun" style:transform="translateY({330 - (count ? ((count - 1) % 24 + 1) / 24 : 0) * 230}px)">{@html SUN}</g></svg>
    <svg id="ktemple" viewBox="0 0 600 706" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style:visibility={painted ? "hidden" : undefined}>{@html PLAIN_TEMPLE}</svg>
    <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
    <canvas id="kpic" role="img" aria-label={KONARK.picture} bind:this={painting}></canvas>
    <svg id="scene" viewBox="0 0 600 706" preserveAspectRatio="xMidYMax meet" aria-hidden="true" bind:this={scene}>
      {@html SCENE}
      {#each { length: SIDE } as _, i}<g transform="translate({SLOT(i)} {446 + TIER(i)})"><use href="#kso" /><g class="slot" visibility={i < on ? "visible" : "hidden"}><circle r="40" cx="1.5" cy="2.5" fill="#1e0a09" opacity=".5" /><use href="#kw" x="-40" y="-40" width="80" height="80" /></g></g>{/each}
      <text id="flank" x="300" y="695" text-anchor="middle" font-size="22" font-weight="700" fill="#5a0f22">{last && !working ? `${KONARK.flank[0]}${num(side + 1)}/${num(last + 1)}${KONARK.flank[1]}` : ""}</text>
      <g id="men" bind:this={men} style:transform="translate({SLOT(at)}px,{TIER(at)}px)" visibility={side < last ? "hidden" : "visible"}>{@html MEN}</g>
      <!-- one's own wheels keep a garland and a lamp; the newest also carries the name -->
      <g id="marks">{#each garlands as m (m.id)}<use href="#kown" transform={spot(m.place - 1)} />{/each}{#if newest && garlands.includes(newest)}<text transform={spot(newest.place - 1)} y="70" text-anchor="middle" font-size="24" font-weight="800" fill="#fff3d6" stroke="#3a0a18" stroke-width="5" paint-order="stroke" {@attach hidden ? undefined : inside(newest.name, newest.place)}>{newest.name}</text>{/if}</g>
      <g id="arr">{#if rolling}{#if !rolling.there}<g transform="translate({rolling.x} {rolling.y}) rotate({rolling.turned})"><use href="#kw" x="-40" y="-40" width="80" height="80" /></g>{/if}<text text-anchor="middle" font-size="26" font-weight="800" fill="#ffe9c4" stroke="#3a2028" stroke-width="6" paint-order="stroke" x={Math.max(70, Math.min(530, rolling.x))} y={rolling.low}>{rolling.name}</text>{/if}</g>
    </svg>
  </div>
  {#if !ONLINE}<div class="center demo-only"><button class="big" id="add" onclick={demoAdd}>{KONARK.add}</button></div>{/if}
</section>
