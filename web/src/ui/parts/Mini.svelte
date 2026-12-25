<!-- A small plain wheel, as a sign. `copy`: many of them on one page use one drawing. -->
<script lang="ts">
  import Wheel from "./Wheel.svelte";
  let { turned = null }: { turned?: number | null } = $props();
</script>

<svg viewBox="-500 -500 1000 1000" aria-hidden="true" style:transform={turned === null ? undefined : `rotate(${turned}deg)`}><Wheel plain /></svg>
