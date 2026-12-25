<!-- The Sun wheel: under the pointer stands the question that is drawn. -->
<script lang="ts">
  import type { DrawProps } from "../../web/src/own";
  import Wheel from "./Wheel.svelte";
  let { answers, now, turned }: DrawProps = $props();
</script>

<div class="sunbox"><i></i><div id="sunwheel" style:transform="rotate({turned}deg)"><svg viewBox="-500 -500 1000 1000" aria-hidden="true"><Wheel {answers} {now} /></svg></div></div>
