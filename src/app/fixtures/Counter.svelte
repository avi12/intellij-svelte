<script lang="ts">
  import { Button, Label, Panel, TextField } from "#src/components/index.js";

  let count = $state(0);
  let name = $state("");
</script>

<Panel class="counter">
  <Label isBold>Count: {count}</Label>
  <TextField placeholder="Name" bind:value={name} />
  {#if name}
    <Label>Hello {name}</Label>
  {/if}
  <Button onclick={() => count += 1}>Add</Button>
</Panel>

<style>
  .counter {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
