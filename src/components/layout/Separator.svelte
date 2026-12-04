<!--
@component
A separator line.

@example
<Separator />
-->
<script lang="ts">
  import type { WidgetProps } from "#src/components/widget/props/base.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: WidgetProps = $props();
</script>

<Widget tag={Tag.SEPARATOR} {...props} />
