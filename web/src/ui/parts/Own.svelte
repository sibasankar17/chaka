<!-- One's answers looked at again, one by one. For one player it is the result; for everybody together the answers sent from this
     phone, with the right ones only after the reveal. -->
<script lang="ts">
  import { unpack, type Answer } from "../../../../engine/rules";
  import { firstLine } from "../../../../engine/text";
  import { COLOURS, N, W, fill, letter, num, openKey, quiz } from "../../facts";
  import { board, results } from "../../game/board.svelte";
  import { event, myEntries, resultOf } from "../../game/event.svelte";
  import { playAgain, show } from "../../game/flow.svelte";
  import { at, round } from "../../game/state.svelte";
  import { ONLINE, glide } from "../../services/env";
  import { sounds } from "../../services/sound";
  import Points from "../event/Points.svelte";
  import look from "virtual:look";
  import { Review } from "../slots";

  const open = $derived(at("own"));
  // what is on show, and what the server says about it
  const all = $derived(ON_TOGETHER ? open ? myEntries() : [] : []), mine = $derived(ON_TOGETHER ? all[board.pick] : undefined), told = $derived(ON_TOGETHER ? mine ? resultOf(mine.id) : null : null);
  const answers: readonly Answer[] = $derived(ON_TOGETHER ? unpack(told?.answers ?? mine?.answers ?? "") : round.answers);
  const key: readonly Answer[] | null = $derived(ON_TOGETHER ? told && results.now?.key ? unpack(results.now.key) : null : openKey);
  const marks = $derived(answers.map((a, q) => a !== null && a === key?.[q])), right = $derived(marks.filter(Boolean).length);
  const over = $derived(ON_TOGETHER ? !ONLINE || event.view?.state === "revealed" : true);

  // a question picked in the picture is shown in the list
  let lit = $state(-1), list = $state<HTMLElement>();
  const pick = (q: number) => { lit = q; sounds.small(0, .08); list?.children[q]?.scrollIntoView({ block: "center", behavior: glide }); };
  /** A tick, if the quiz has no sign of its own. */
  const MARK = look.mark ?? `<circle r="21" fill="var(--C)"/><path d="M-10 0L-3 8L11 -8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  $effect(() => { if (open) lit = -1; });
</script>

{#snippet line(q: number, a: Answer, what: string, good: boolean, sign = false)}
  {#if a !== null}<p class={["ans", { good }]} style:--c={COLOURS[a]}><i class="a{a}">{letter(a)}</i><span><small>{what}</small>{quiz.questions[q].options[a]}</span>{#if sign}<svg viewBox="-25 -25 50 50" aria-hidden="true">{@html MARK}</svg>{/if}</p>{/if}
{/snippet}

<section class="view" id="own" hidden={!open}>
  {#if open}
    <h1>{ON_TOGETHER ? W.event.own.title : W.review.title}</h1>
    {#if ON_TOGETHER}
      <p id="ownname" hidden={all.length > 1}>{mine?.name}</p>
      <select id="ownpick" aria-label={W.event.own.whose} hidden={all.length < 2} bind:value={board.pick}>{#each all as w, i (w.id)}<option value={i}>{w.name}</option>{/each}</select>
    {:else}<p id="ownsay" role="status"><b>{fill(W.review.score, right, N)}</b></p>{/if}
    <Review {answers} {marks} {pick} label={ON_TOGETHER ? W.event.own.title : W.play.board} />
    <p id="owntip">{W.review.tip}{#if !ON_TOGETHER && right}<br>{W.review.marks}{/if}</p>
    {#if ON_TOGETHER}
      <div id="ownsay" role="status">
        {#if told && told.score !== undefined}<b>{W.event.own.total} {num(told.score)}</b>{num(results.now!.of)}{W.event.own.placeOf}{num(told.rank ?? 0)}<Points of={told} />{#if key && right}{W.review.marks}{/if}
        {:else if told?.guest}{W.event.roll.guest}{#if key && right}<br>{W.review.marks}{/if}
        {:else if ONLINE && !results.now}{over ? W.event.own.coming : W.event.own.later}{/if}
      </div>
    {/if}
    <ol id="ownlist" bind:this={list}>
      {#each quiz.questions as { ask, story }, q}
        {const a = $derived(answers[q] ?? null)}{const k = $derived(key?.[q] ?? null)}{const good = $derived(a !== null && a === k)}
        <li class={{ lit: lit === q }}>
          <p class="q"><i>{num(q + 1)}</i><span>{ask}</span></p>
          {#if a === null}<p class="ans none">{W.review.blank}</p>{:else}{@render line(q, a, good ? W.review.yourRight : W.review.yours, good, good)}{/if}
          {#if k !== null && !good}{@render line(q, k, W.review.right, true)}{/if}
          {#if ON_STORIES && story && key}{const first = $derived(firstLine(story))}<details><summary>{first}</summary><p>{story.slice(first.length)}</p></details>{/if}
        </li>
      {/each}
    </ol>
    <div class="center">
      {#if !ON_TOGETHER}<button class="big" id="replay" onclick={playAgain}>{W.review.again}</button>
      {:else if over}<button class="big" id="ownboard" onclick={() => show("board")}>{W.event.own.winners}</button>{/if}
    </div>
  {/if}
</section>
