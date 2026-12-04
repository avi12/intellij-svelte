<!--
@component
A container, laid out by its CSS.

@example
<Panel style="display: flex; gap: 8px"><Button>Run</Button></Panel>
-->
<script lang="ts">
  import type { PanelProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: PanelProps = $props();
</script>

<Widget tag={Tag.PANEL} {...props} />
