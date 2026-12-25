<!-- The winners' page: the groups while people play, then the draw, then the race. Every phone sees it together. -->
<script lang="ts">
  import { board } from "../../game/board.svelte";
  import { at } from "../../game/state.svelte";
  import Drawn from "./Drawn.svelte";
  import Leading from "./Leading.svelte";
  import Race from "./Race.svelte";
</script>

<section class="view" id="board" hidden={!at("board")}>
  <div id="live" hidden={board.part !== "live"}><Leading /></div>
  {#if ON_SUNWHEEL}<div id="sunny" hidden={board.part !== "sun"}><Drawn /></div>{/if}
  <div id="race" hidden={board.part !== "race"}><Race /></div>
</section>
