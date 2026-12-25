<script lang="ts">
  import { line } from "./desk.svelte";
</script>

<div class="card"><h2>Steps for the day</h2><ol>
  <li>Everyone opens the game, writes their name and waits in the lobby. Start the countdown, or tap Open: all their phones begin together.</li>
  <li>Close the quiz. Ask everyone to keep the game open on their phone. The top of “Run” says about how many people have not sent their wheel yet.</li>
  {#if ON_SUNWHEEL}<li>Spin the Sun wheel about 5 times. It turns on every phone together. Call it out too: “Who chose this answer? Hands up!”</li>{/if}
  <li>Reveal the winners.{ON_SUNWHEEL ? " If there is a tie at the top, close, spin once more, reveal again." : ""}</li></ol></div>
<div class="grid"><button id="out" onclick={() => line.signOut()}>Sign out</button><button id="outall" class={{ sure: line.is("all") }} onclick={() => line.twice("all", () => line.signOutAll())}>{line.label("all", "Sign out everywhere")}</button></div>
