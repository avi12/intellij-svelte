<script lang="ts" module>
  import { definePanel } from "intellij-svelte/entrypoints";
  import { PanelLocation } from "intellij-svelte/enums";

  export const entrypoint = definePanel({
    title: "Hello",
    location: PanelLocation.RIGHT
  });
</script>

<script lang="ts">
  import { Button, Label, Panel } from "intellij-svelte/components";

  let count = $state(0);
</script>

<Panel class="hello">
  <Label>Hello from Svelte: clicked {count} times</Label>
  <Button onclick={() => count++}>Click me</Button>
</Panel>

<style>
  .hello {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
