<script lang="ts">
  import type { RevealProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: RevealProps = $props();
</script>

<Widget tag={Tag.REVEAL} {...props} />
