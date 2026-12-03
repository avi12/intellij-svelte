<script lang="ts">
  import type { SvgImageProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  // `<SvgImage svg={source} label="Request flow" />`
  const props: SvgImageProps = $props();
</script>

<Widget tag={Tag.SVG_IMAGE} {...props} />
