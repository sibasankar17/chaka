<!-- Where the points of a wheel come from. -->
<script lang="ts">
  import type { Marks } from "../../../../engine/protocol";
  import { W, num } from "../../facts";
  let { of }: { of: Partial<Marks> } = $props();
</script>

<span class="pts"><span>{W.event.board.built} {num(of.built ?? 0)}</span><span>{W.event.board.right} {num(of.right ?? 0)}</span>{#if ON_SUNWHEEL}<span>{W.sun.short} {num(of.sun ?? 0)}</span>{/if}{#if of.own}<span>{W.event.board.own} {num(of.own)}</span>{/if}</span>
