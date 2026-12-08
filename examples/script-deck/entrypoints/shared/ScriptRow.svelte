<script lang="ts">
  import { Label, Panel } from "intellij-svelte/components";

  import type { Script } from "./scripts.ts";

  let { script }: { script: Script | undefined } = $props();
</script>

<Panel class="script-row">
  <Label isBold>{script?.name}</Label>
  <Label class="command">{script?.command}</Label>
</Panel>

<style>
  .script-row {
    display: flex;
    gap: 8px;
    padding: 2px 4px;
  }

  .command {
    color: light-dark(#71717a, #9da0a8);
  }
</style>
