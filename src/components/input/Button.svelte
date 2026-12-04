<!--
@component
A push button.

@example
<Button isDefault onclick={save}>Save</Button>
-->
<script lang="ts">
  import type { ButtonProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const props: ButtonProps = $props();
</script>

<Widget tag={Tag.BUTTON} {...props} />
