<!--
@component
Formatted text, drawn by Swing's HTML support.

@example
<HtmlPane html="<b>3</b> open" onlinkclick={({ href }) => openInBrowser(href)} />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { HtmlPaneProps } from "#src/components/widget/props/display.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { linkEventSchema } from "#src/protocol/names/widget-events.js";

  const { onlinkclick, ...rest }: HtmlPaneProps = $props();
</script>

<Widget
  onlinkclick={parsedHandler({
    schema: linkEventSchema,
    handler: event => onlinkclick?.(event)
  })}
  tag={Tag.HTML_PANE}
  {...rest}
/>
