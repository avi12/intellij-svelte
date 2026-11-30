<script lang="ts">
  import type { TabProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: TabProps = $props();
</script>

<Widget tag={Tag.TAB} {...props} />
