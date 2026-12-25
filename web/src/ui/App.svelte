<!-- The page: every screen stays mounted, and one of them is on show. -->
<script lang="ts">
  import look from "virtual:look";
  import screens from "virtual:screens";
  import { menu } from "../game/event.svelte";
  import { enter } from "../game/flow.svelte";
  import { at, ui } from "../game/state.svelte";
  import { artUrl } from "../services/library.svelte";
  import Header from "./parts/Header.svelte";
  import Start from "./parts/Start.svelte";
  import Prefs from "./parts/Prefs.svelte";
  import Question from "./parts/Question.svelte";
  import Own from "./parts/Own.svelte";
  import Half from "./parts/Half.svelte";
  import Petals from "./parts/Petals.svelte";
  import Lobby from "./event/Lobby.svelte";
  import Plain from "./event/Place.svelte";
  import Board from "./event/Board.svelte";
  import NameForm from "./event/NameForm.svelte";
  import Roll from "./event/Roll.svelte";
  import Notice from "./event/Notice.svelte";
  import Nav from "./event/Nav.svelte";

  const Gate = screens.Gate ?? Start, body = document.body;
  if (look.dawn) body.style.setProperty("--dawn", `url("${new URL(artUrl(look.dawn), location.href)}")`);
  $effect(() => {
    body.classList.toggle("building", at("build")); body.classList.toggle("playing", !ON_TOGETHER || !menu());
    if (ON_TOGETHER && look.dawn) body.classList.toggle("dawn", at("lobby"));
  });
</script>

{#if look.edge}<svg class="frieze" id="edge" viewBox="0 0 1600 26" preserveAspectRatio="xMidYMin slice" aria-hidden="true">{@html look.edge}</svg>{/if}
<Header />
<Gate hidden={!ui.gate} passing={ui.passing} enter={(tap, sure) => enter(!!tap?.isTrusted, sure)} />
{#if ON_TOGETHER}<Notice />{/if}
<Prefs />
<main inert={ui.gate || ui.prefs}>
  {#if ON_TOGETHER}<Lobby />{/if}
  <Question />
  {#if ON_TOGETHER}{const Place = screens.Place ?? Plain}<Place hidden={!at("place")} /><Board />{/if}
  <Own />
</main>
{#if ON_TOGETHER}<NameForm /><Roll />{/if}
<Half />
<Petals />
{#if ON_TOGETHER}<Nav />{/if}
