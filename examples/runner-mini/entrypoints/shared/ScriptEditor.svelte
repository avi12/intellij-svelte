<script lang="ts">
  import { Label, Panel, TextField } from "intellij-svelte/components";
  import type { RunEditorProps } from "intellij-svelte/entrypoints";

  import type { Options } from "./options.ts";

  let { options }: RunEditorProps<Options> = $props();
</script>

<Panel class="run-editor">
  <Label>Script</Label>
  <TextField placeholder="Absolute path of a .mjs file" bind:value={$options.script} />
  <Label>Argument</Label>
  <TextField bind:value={$options.argument} />
</Panel>

<style>
  :global(.run-editor) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px;
  }
</style>
