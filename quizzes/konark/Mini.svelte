<!-- A small plain wheel, as a sign. -->
<script lang="ts">
  import type { SignProps } from "../../web/src/own";
  import Wheel from "./Wheel.svelte";
  let { turned = null }: SignProps = $props();
</script>

<svg viewBox="-500 -500 1000 1000" aria-hidden="true" style:transform={turned === null ? undefined : `rotate(${turned}deg)`}><Wheel plain /></svg>
