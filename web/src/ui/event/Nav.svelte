<!-- The menu at the bottom; away while somebody plays. -->
<script lang="ts">
  import "../styles/event.css";
  import { W } from "../../facts";
  import { PLACE, show } from "../../game/flow.svelte";
  import { ui, type Screen } from "../../game/state.svelte";

  const items: [Screen, string, string][] = [["lobby", "lobby", W.event.nav.lobby], ["place", PLACE, W.event.nav.place], ["board", "board", W.event.nav.board]];
</script>

<nav inert={ui.gate || ui.prefs}>
  {#each items as [to, name, text]}<button data-v={name} aria-current={ui.screen === to ? "page" : undefined} onclick={() => show(to)}>{text}</button>{/each}
</nav>
