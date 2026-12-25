<!-- Nine small tiles: somebody's finished answers. -->
<script lang="ts">
  import type { SignProps } from "../../own";
  import { COLOURS } from "../../facts";
  let { turned = null }: SignProps = $props();
</script>

<svg viewBox="0 0 50 50" aria-hidden="true" style:transform={turned === null ? undefined : `rotate(${turned}deg)`}><rect width="50" height="50" rx="10" fill="var(--deep)" />{#each { length: 9 } as _, i}<rect x={6 + i % 3 * 13} y={6 + Math.floor(i / 3) * 13} width="12" height="12" rx="3" fill={COLOURS[(i * 3 + Math.floor(i / 3)) % 4]} />{/each}</svg>
