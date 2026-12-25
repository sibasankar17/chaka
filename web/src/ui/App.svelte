<script lang="ts">
  import type { View } from "../../../engine/protocol";
  import { od } from "../../../engine/text";
  import { FAMILY, GATHERING } from "../../../data/words";
  import { backend } from "../services/backend";

  let view = $state.raw<View | null>(null);
  backend.start({ view: v => { view = v; }, note: () => {}, opened: () => {} });
</script>

<header><div id="title">{FAMILY}<small>{GATHERING}</small></div></header>
{#if view}
  <main>
    <p id="lobcount">{od(view.count)}</p>
    <ul>{#each view.recent as w}<li>{w.name}</li>{/each}</ul>
  </main>
{/if}

<style>
  header { height: 60px; display: grid; place-items: center; border-bottom: 1px solid var(--stone2); }
  #title { text-align: center; color: var(--stone); font-weight: 800; font-size: clamp(17px, 5.2vw, 22px); line-height: 1.2; }
  small { display: block; font-size: .68em; font-weight: 600; color: var(--ivory); }
  main { padding: 16px; text-align: center; }
  #lobcount { margin: 0; font-size: 64px; font-weight: 800; color: var(--stone); }
  ul { margin: 0; padding: 0; list-style: none; }
</style>
