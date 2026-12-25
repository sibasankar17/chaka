<script lang="ts" module>
  /** A small flame on the rim: this story was opened, or this answer was right. */
  export const FLAME = `<circle r="24" fill="var(--lit)" opacity=".45"/><path d="M0 -21Q13 -3 8 8Q0 17 -8 8Q-13 -3 0 -21z" fill="var(--B)"/><path d="M0 -7Q6 3 4 8Q0 12 -4 8Q-6 3 0 -7z" fill="#fff3c4"/>`;
</script>

<!-- The wheel: one spoke for every question, one circle for every answer. Used everywhere a wheel is seen.
     Only the spoke that changes is drawn again. -->
<script lang="ts">
  import look from "virtual:look";
  import { FOUR, type Answer } from "../../../../engine/rules";
  import { COLOURS, N, SHAPE, STEP, letter, num } from "../../facts";
  import { artUrl } from "../../services/library.svelte";

  let { answers = [], now = -1, lamps, plain = false }: {
    answers?: readonly Answer[];
    /** The spoke of the question on show. */
    now?: number;
    lamps?: readonly boolean[];
    /** Small and without letters. */
    plain?: boolean;
  } = $props();

  const pics = $derived(plain ? undefined : look.wheel), size = Math.min(1.1, 24 / N), room = Math.min(1, size), BIG = 1 + (size - 1) * .8;
  /** Where the circles of a spoke are: fewer answers, more room between them. */
  const radius = (c: number, a: number) => Math.round(285 + (a - (c - 1) / 2) * 60 * (c < 4 ? 1.25 : 1));
  const ticks = Array.from({ length: N * 3 }, (_, i) => i);
</script>

<circle r="492" fill="var(--ink)" /><circle r="484" fill="var(--stone)" /><circle r="446" fill="var(--ink)" /><circle r="440" fill="var(--wheel)" />
{#each ticks as i}<circle r={i % 3 ? 6 : 10} cy="-465" fill={i % 3 ? "var(--stone2)" : "var(--red)"} transform="rotate({(i + .5) * STEP / 3})" />{/each}
{#if pics}<image href={artUrl(pics.rim)} x="-500" y="-500" width="1000" height="1000" />{/if}
{#each SHAPE.choices as c, q}
  {const wide = $derived(q % 3 === 0)}{const w = $derived(wide ? 34 : 9)}{const me = $derived(q === now)}{const chosen = $derived(answers[q] ?? null)}
  <g class="spoke" data-q={q} transform="rotate({q * STEP})">
    <path d="M-9 -120L{-w} -285L-9 -442H9L{w} -285L9 -120z" fill={wide ? "var(--stone)" : "var(--stone2)"} />
    {#if plain}
      {#each FOUR.slice(0, c) as a}<circle cy={-radius(c, a)} r="13" fill="var(--ivory)" stroke="var(--ink)" stroke-width="3" />{/each}
    {:else}
      {#if pics}{#if wide}<image href={artUrl(pics.broad)} x="-58" y="-446" width="116" height="330" preserveAspectRatio="none" />{:else}<image href={artUrl(pics.thin)} x="-13" y="-446" width="26" height="330" preserveAspectRatio="none" />{/if}{/if}
      {#each FOUR.slice(0, c) as a}
        {const on = $derived(chosen === a)}{const dim = $derived(chosen !== null && !on && !me)}{const y = $derived(-radius(c, a))}
        <circle class="bead" cy={y} r={(on ? 25 : dim ? 11 : me ? 24 : 19) * BIG} fill={on ? COLOURS[a] : "var(--ivory)"} stroke={me && !on ? COLOURS[a] : "var(--ink)"} stroke-width={on || me ? 5 : 3} />
        {#if !dim}<text y={y + 8} text-anchor="middle" font-size={(on || me ? 26 : 21) * BIG} font-weight="800" fill={on && a ? "#fff" : "var(--ink)"}>{letter(a)}</text>{/if}
      {/each}
      <text y={me ? -406 : -408} text-anchor="middle" font-size={me ? 36 : 26} font-weight="800" fill={me ? "var(--lit)" : "var(--ivory)"} stroke="var(--wheel)" stroke-width="7" paint-order="stroke">{num(q + 1)}</text>
      {#if lamps?.[q]}<g class="rimlamp" transform="translate(0 -464)">{@html FLAME}</g>{/if}
      <!-- the number opens the question, each letter picks that answer -->
      <rect class="tap" x={-52 * room} y="-492" width={104 * room} height="87" fill="transparent" />
      {#each FOUR.slice(0, c) as a}{const h = $derived(radius(c, a) * .13 * size)}<rect class="tap" data-a={a} x={-h} y={-radius(c, a) - 30} width={h * 2} height="60" fill="transparent" />{/each}
    {/if}
  </g>
{/each}
<circle r="142" fill="var(--ink)" /><circle r="135" fill="var(--stone)" />
{#each { length: 16 } as _, i}<path d="M0 -128Q17 -108 0 -88Q-17 -108 0 -128z" fill="var(--red)" transform="rotate({i * 22.5})" />{/each}
<circle r="84" fill="var(--red)" />
