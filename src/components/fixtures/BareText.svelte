<script lang="ts">
  import Button from "#src/components/input/Button.svelte";
  import Label from "#src/components/display/Label.svelte";
  import Panel from "#src/components/layout/Panel.svelte";

  let name = $state("world");
  let isShown = $state(true);
</script>

<Panel class="box">
  Hello <Label isBold>{name}</Label>
  {#if isShown}
    and
    goodbye
  {/if}
  <Button onclick={() => (name = "there")}>Rename</Button>
  <Button onclick={() => (isShown = !isShown)}><Label>Icon</Label> Toggle {name}</Button>
</Panel>

<style>
  :global(.box) {
    color: #ff0000;
  }

  :global(.box > *) {
    padding: 4px;
  }
</style>
