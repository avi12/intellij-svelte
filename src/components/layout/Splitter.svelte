<!--
@component
Two children with a draggable divider.

@example
<Splitter proportion={0.3}><List {items} /><Panel /></Splitter>
-->
<script lang="ts">
  import type { SplitterProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: SplitterProps = $props();
</script>

<Widget tag={Tag.SPLITTER} {...props} />
