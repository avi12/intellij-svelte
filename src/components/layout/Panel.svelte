<script lang="ts">
  import type { PanelProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: PanelProps = $props();
</script>

<Widget tag={Tag.PANEL} {...props} />
