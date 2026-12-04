<!--
@component
A tooltip holding components.

@example
<Tooltip>
  {#snippet anchor()}<Button>Info</Button>{/snippet}
  <Label>Details</Label>
</Tooltip>
-->
<script lang="ts">
  import Panel from "#src/components/layout/Panel.svelte";
  import type { TooltipProps } from "#src/components/widget/props/overlay.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const { anchor, children, ...rest }: TooltipProps = $props();
</script>

<Widget tag={Tag.TOOLTIP} {...rest}>
  <Panel>{@render anchor()}</Panel>
  <Panel>{@render children?.()}</Panel>
</Widget>
