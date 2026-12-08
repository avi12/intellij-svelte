<script lang="ts">
  import { Label, Panel, TextField } from "intellij-svelte/components";
  import type { RunEditorProps } from "intellij-svelte/entrypoints";

  import ManagerPicker from "./ManagerPicker.svelte";
  import type { Options } from "./run-options.ts";

  let { options }: RunEditorProps<Options> = $props();
</script>

<Panel class="run-editor">
  <Label>Script</Label>
  <TextField placeholder="A script of package.json" bind:value={$options.script} />
  <Label>Package manager</Label>
  <ManagerPicker bind:value={$options.packageManager} />
</Panel>

<style>
  .run-editor {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px;
  }
</style>
