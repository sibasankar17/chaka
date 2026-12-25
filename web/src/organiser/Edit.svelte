<script lang="ts">
  // A misspelt name, or a village written in two ways.
  import type { Desk } from "../../../engine/protocol";
  import { LIMITS } from "../../../engine/rules";
  import { line } from "./desk.svelte";

  let { d }: { d: Desk } = $props();
  let dialog = $state<HTMLDialogElement>(), name = $state(""), village = $state("");
  const e = $derived(line.editing), known = $derived([...new Set([...d.places, ...d.typed.map(t => t.v)])]);
  $effect(() => { if (e && dialog && !dialog.open) { name = e.name ?? ""; village = e.village; dialog.returnValue = ""; dialog.showModal(); } });
  async function closed() {
    const was = line.editing; line.editing = null;
    if (was && dialog?.returnValue === "ok" && await line.act("edit", { ...was.which, name, village }, was.seen)) line.say("Saved.");
  }
</script>

<dialog id="edit" bind:this={dialog} onclose={closed}><form method="dialog" id="editform"><h2 id="edith">{e?.title}</h2>
  <label id="editn" hidden={e?.name === null}>Name<input id="ename" maxlength={LIMITS.name} bind:value={name}></label>
  {#if ON_GROUPS}<label>Village<input id="evill" maxlength={LIMITS.name} required list="vlist" bind:value={village}></label><datalist id="vlist">{#each known as v (v)}<option value={v}></option>{/each}</datalist>{/if}
  <div class="grid"><button type="button" id="ecancel" onclick={() => dialog?.close()}>Cancel</button><button class="go" value="ok">Save</button></div></form></dialog>
