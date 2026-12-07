<script lang="ts">
  import { Label } from "#src/components/index.js";
  import type { EditorProps } from "#src/pipeline/kinds/views/editor.js";

  let { document }: EditorProps = $props();
</script>

<Label>{document.path}: {document.text}</Label>
