<script lang="ts">
  import { Label, Panel } from "#src/components/index.js";

  import ScopedChild from "./ScopedChild.svelte";

  let isOn = $state(true);
</script>

<Panel>
  <Label class="title">Parent</Label>
  <ScopedChild class={["mine", { on: isOn }]} />
</Panel>

<style>
  .title {
    gap: 4px;
  }

  .mine {
    padding: 7px;
  }

  .on :global(.title) {
    margin: 1px;
  }
</style>
