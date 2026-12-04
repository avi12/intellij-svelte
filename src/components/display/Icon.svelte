<!--
@component
An icon alone, one of the IDE's or an image file.

@example
<Icon name="AllIcons.Actions.Copy" label="Copy" />
-->
<script lang="ts">
  import type { IconProps } from "#src/components/widget/props/display.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  // `<Icon name="AllIcons.Actions.Copy" />` or `<Icon src={runtime.getURL("icons/run.svg")} />`
  const { name, src, ...props }: IconProps = $props();
</script>

<Widget icon={name} iconSrc={src} tag={Tag.LABEL} {...props} />
