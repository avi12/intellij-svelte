<!--
@component
Slides its child in and out of view.

@example
<Reveal {isOpen}><Label>Details</Label></Reveal>
-->
<script lang="ts">
  import type { RevealProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: RevealProps = $props();
</script>

<Widget tag={Tag.REVEAL} {...props} />
