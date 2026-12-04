<!--
@component
Text that is read, not pressed.

@example
<Label isBold>Todos: {count}</Label>
-->
<script lang="ts">
  import type { LabelProps } from "#src/components/widget/props/display.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: LabelProps = $props();
</script>

<Widget tag={Tag.LABEL} {...props} />
