<!--
@component
The IDE's spinning icon.

@example
<Spinner label="Loading" />
-->
<script lang="ts">
  import type { SpinnerProps } from "#src/components/widget/props/display.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: SpinnerProps = $props();
</script>

<Widget tag={Tag.SPINNER} {...props} />
