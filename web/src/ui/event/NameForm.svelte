<!-- Whose wheel is this? Over the page, if there is no name yet or the server did not take it. -->
<script lang="ts">
  import { W } from "../../facts";
  import { dropForm, form, send } from "../../game/event.svelte";
  import { ui } from "../../game/state.svelte";
  const F = W.event.form;
</script>

<div id="who" hidden={!ui.form}><form id="whoform" autocomplete="off" onsubmit={e => { e.preventDefault(); void send(); }}>
  <h1>{F.whose}</h1>
  {#if ON_GROUPS}<label>{F.group}<input id="wvill" maxlength="40" required bind:value={form.village}></label>{/if}
  <label>{F.name}<input id="wname" maxlength="40" required bind:value={form.name}></label>
  <p>{F.seen}</p>
  <p id="werr" role="alert" hidden={!form.why}>{form.why}</p>
  <div class="center"><button class="big" id="wgo" disabled={form.busy}>{W.play.finish}</button><button type="button" class="ghost" id="wcancel" onclick={dropForm}>{W.common.back}</button></div>
</form></div>
