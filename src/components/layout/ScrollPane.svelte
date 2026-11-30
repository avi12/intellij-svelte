<script lang="ts">
  import type { ContainerProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: ContainerProps = $props();
</script>

<Widget tag={Tag.SCROLL_PANE} {...props} />
