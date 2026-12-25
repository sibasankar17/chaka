<!-- Everything is answered: finish, or change something. -->
<script lang="ts">
  import { W, openKey } from "../../facts";
  import { form, roll } from "../../game/event.svelte";
  import { result } from "../../game/flow.svelte";
  import { change } from "../../game/play.svelte";
  import { ui } from "../../game/state.svelte";
</script>

<div id="ready" hidden={!ui.ready}>
  <h1>{W.play.ready}</h1>
  <div class="center">
    {#if ON_TOGETHER}<button class="big" id="rollbtn" disabled={form.busy} onclick={roll}>{W.play.finish}</button>{:else}<button class="big" id="rollbtn" onclick={result}>{W.play.finish}</button>{/if}
    {#if !openKey}<button class="ghost" id="again" disabled={ON_TOGETHER && form.busy} onclick={change}>{W.common.change}</button>{/if}
  </div>
</div>
