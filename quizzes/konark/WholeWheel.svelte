<!-- The whole wheel rolls in, and then turns slowly: at half of the questions, and when it has been sent. -->
<script lang="ts">
  import type { WholeProps } from "../../web/src/own";
  import Wheel from "./Wheel.svelte";
  let { answers, where }: WholeProps = $props();
</script>

<div class="wholewheel" id={where === "half" ? "halfwheel" : "rollwheel"}><svg viewBox="-500 -500 1000 1000" aria-hidden="true"><Wheel {answers} /></svg></div>
