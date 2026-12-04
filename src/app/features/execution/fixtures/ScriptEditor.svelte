<script lang="ts">
  import { TextField } from "#src/components/index.js";
  import type { RunEditorProps } from "#src/pipeline/kinds/execution/run-definition.js";

  let { options }: RunEditorProps<{ script: string }> = $props();
</script>

<TextField bind:value={$options.script} />
