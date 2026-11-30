<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Hello",
    anchor: ToolWindowAnchor.RIGHT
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
