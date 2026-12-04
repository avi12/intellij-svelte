<!--
@component
A progress bar.

@example
<ProgressBar value={done / total} />
-->
<script lang="ts">
  import type { ProgressBarProps } from "#src/components/widget/props/display.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: ProgressBarProps = $props();
</script>

<Widget tag={Tag.PROGRESS_BAR} {...props} />
