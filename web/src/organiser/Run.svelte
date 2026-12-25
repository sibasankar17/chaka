<script lang="ts">
  // One big next step at a time: countdown or open, close, spin, reveal.
  import type { Desk } from "../../../engine/protocol";
  import { LIMITS } from "../../../engine/rules";
  import { letter, quiz } from "../facts";
  import { buzz } from "../services/env";
  import { line, moment, wheels, when } from "./desk.svelte";
  import { saveList } from "./list";

  let { d }: { d: Desk } = $props();
  const SPINS = 5, WHEEL_TURNS = 8500;
  const language = new Intl.DisplayNames("en", { type: "language" }).of(quiz.page.lang);
  const s = $derived(d.state), n = $derived(d.spins.length);
  const can = $derived({
    open: (s === "waiting" || s === "closed") && !n, close: s === "open" || s === "revealed", reveal: (s === "open" || s === "closed") && d.count > 0,
    spin: ON_SUNWHEEL && s === "closed" && d.count > 0, unspin: ON_SUNWHEEL && s === "closed" && n > 0,
  });
  const next = $derived(s === "waiting" ? "open" : s === "open" ? "close" : s !== "closed" ? "" : !d.count ? "open" : can.spin && n < SPINS ? "spin" : "reveal");
  /** Somebody who had begun before the close can still send the wheel, and it counts until something has been revealed. */
  const missing = $derived(s === "closed" && !n && d.started
    ? ` About ${d.started} ${d.started === 1 ? "person has" : "people have"} started but not sent a wheel. It still counts until ${ON_SUNWHEEL ? "the first spin" : "the reveal"}.` : "");
  const hint = $derived((s === "waiting" ? d.start ? "The countdown is running." : "Next: start the countdown or open the quiz."
    : s === "open" ? "Next: close it when everybody has finished."
    : s === "revealed" ? "Finished. Reset the quiz to play again."
    : !d.count ? n ? "No wheel is left. Reset the quiz to play again." : "No wheel has come in. Wait a little, or open the quiz again."
    : ON_SUNWHEEL && next === "spin" ? `Next: spin the Sun wheel (${n} of about ${SPINS}).` : "Next: reveal the winners.") + missing + (d.key ? "" : " No answer key is set, so right answers get no points."));

  function press(what: "open" | "close" | "reveal") { if (what === "open" && s === "waiting") void line.act(what); else line.twice(what, seen => line.act(what, {}, seen)); }

  /* ---------- the Sun wheel: it turns on every phone together, so the next spin waits until it has stopped ---------- */
  let turning = $state(false);
  async function spin() {
    turning = true; const ok = await line.act("spin", { n }), last = line.data?.spins.at(-1);
    if (ok && last) { buzz(80); line.say(`Spinning… it will land on ${last.q + 1}-${letter(last.a)} (${wheels(last.hits)})`); }
    setTimeout(() => { turning = false; }, ok ? WHEEL_TURNS : 800);
  }
  const unspin = () => line.twice("unspin", async seen => { if (await line.act("unspin", { n: seen.spins }, seen)) line.say("The last spin is taken back."); });

  /* ---------- reset: the list as it is at this moment is saved first ---------- */
  const reset = () => line.twice("reset", async seen => {
    if (!await line.look()) { if (line.data) line.say("No connection to the quiz server. Nothing was deleted."); return; }
    const all = line.data?.entries ?? []; if (all.length) saveList(all);
    if (await line.act("reset", { confirm: "DELETE ALL" }, seen)) line.say(all.length ? `Reset. ${wheels(all.length)} deleted, the list was downloaded first.` : "Reset. The quiz is not open.");
  }, d.count ? `Tap again: delete ${wheels(d.count)}` : "Tap again to reset");

  /* ---------- countdown ---------- */
  let now = $state(line.now()), day = $state(""), asked = 0;
  $effect(() => { if (!d.start) return; const t = setInterval(tick, 250); tick(); return () => clearInterval(t); });
  function tick() {
    now = line.now();       // at zero the server opens the quiz by itself; this page only looks whether it has
    if (d.start && d.start - now < -1200 && Date.now() - asked > 4000) { asked = Date.now(); void line.look(); }
  }
  const two = (x: number) => String(x).padStart(2, "0");
  const left = $derived.by(() => { const x = Math.max(0, Math.ceil(((d.start ?? 0) - now) / 1000)); return `${x >= 86400 ? Math.floor(x / 86400) + " d " : ""}${two(Math.floor(x / 3600) % 24)}:${two(Math.floor(x / 60) % 60)}:${two(x % 60)}`; });
  const count = (minutes: number) => line.act("countdown", { at: line.now() + minutes * 60000 });
  function pick() { const at = moment(day); if (at) void line.act("countdown", { at }); else line.say("Pick the day and time first."); }

  let note = $state("");
  async function tell(e: SubmitEvent) { e.preventDefault(); if (await line.act("note", { text: note })) { note = ""; line.say(`Sent to ${line.data?.screens ?? 0} ${line.data?.screens === 1 ? "phone" : "phones"}.`); } }
</script>

{#snippet step(what: "open" | "close" | "reveal", text: string)}
  <button data-do={what} hidden={!can[what]} class={{ go: next === what, sure: line.is(what) }} onclick={() => press(what)}>{line.label(what, text)}</button>
{/snippet}

<div class="card"><p id="hint">{hint}</p>
  <div class="grid acts">
    {@render step("open", "Open the quiz")}
    {@render step("close", "Close the quiz")}
    {#if ON_SUNWHEEL}
      <button id="spin" hidden={!can.spin} disabled={turning} class={{ go: next === "spin" }} onclick={spin}>Spin the Sun wheel</button>
      <button id="unspin" hidden={!can.unspin} disabled={turning} class={{ sure: line.is("unspin") }} onclick={unspin}>{line.label("unspin", "Undo last spin")}</button>
    {/if}
    {@render step("reveal", "Reveal the winners")}
    <button id="reset" class={["danger wide", line.is("reset") && "sure"]} onclick={reset}>{line.label("reset", "Reset the quiz")}</button>
  </div>
  <p class="under">Reset deletes every wheel and starts a new round. The list is downloaded first.{ON_GROUPS ? " Your villages stay." : ""}</p></div>

<div class="card" id="cdcard" hidden={s !== "waiting"}><h2>Start countdown</h2>
  <p id="cdnow">{d.start ? `The quiz opens by itself in ${left} (${when(d.start)})` : "Off. When you start it, every phone counts down and the quiz opens by itself at zero."}</p>
  <div class="grid" id="cdset" hidden={!!d.start}>
    {#each [1, 5, 10, 30] as m (m)}<button data-min={m} onclick={() => count(m)}>{m} min</button>{/each}
    <label class="wide">Or pick the day and time<input type="datetime-local" id="cdat" bind:value={day}></label><button id="cdgo" class="wide" onclick={pick}>Start countdown</button></div>
  <button id="cdstop" class={["danger", line.is("stop") && "sure"]} hidden={!d.start} onclick={() => line.twice("stop", seen => line.act("stop_countdown", {}, seen))}>{line.label("stop", "Stop countdown")}</button></div>

<form class="card" id="noteform" onsubmit={tell}><h2>Message to every phone</h2><p>Shows at the top of every open game for 12 seconds. Write it in {language}.</p>
  <div class="row"><input id="note" maxlength={LIMITS.note} required aria-label="Message" bind:value={note}><button>Send</button></div></form>
