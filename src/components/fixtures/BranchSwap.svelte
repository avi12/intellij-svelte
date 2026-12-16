<script lang="ts">
  import Wrapped from "#src/components/fixtures/swap/Wrapped.svelte";
  import Player from "#src/components/fixtures/swap/Player.svelte";
  import Label from "#src/components/display/Label.svelte";
  import Panel from "#src/components/layout/Panel.svelte";

  // A disabled no-op button that a branch swaps for an enabled one with a real handler
  let hasClip = $state(false);
  let rewinds = $state(0);
</script>

<Panel>
  {#if hasClip}
    <Player onrewind={() => (rewinds += 1)} />
  {:else}
    <Wrapped isEnabled={false} label="rewind" onclick={() => undefined} />
    <Wrapped label="play" onclick={() => (hasClip = true)} />
  {/if}
  <Label>rewinds {rewinds}</Label>
</Panel>
