<!--
@component
Scrolls its child.

@example
<ScrollPane isStickingToEnd><Label>{log}</Label></ScrollPane>
-->
<script lang="ts">
  import { sendToElement } from "#src/components/widget/element-message.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { ScrollPaneProps } from "#src/components/widget/props/layout.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { scrollEventSchema } from "#src/protocol/names/widget-events.js";

  const { onscroll, ...rest }: ScrollPaneProps = $props();
  let element: unknown = $state.raw();
  let scrollTop = $state.raw(0);

  /** Scrolls to `top` pixels from the start, as `Element.scrollTo` does: `pane.scrollTo({ top: 0 })`. */
  export function scrollTo({ top }: { top: number }) {
    scrollTop = Math.round(top);
    sendToElement({
      element,
      message: {
        scrollTop
      }
    });
  }

  /** How far down the pane is scrolled now, in pixels: `pane.getScrollTop()`. */
  export function getScrollTop() {
    return scrollTop;
  }
</script>

<Widget
  onscroll={parsedHandler({
    schema: scrollEventSchema,
    handler(event) {
      ({ scrollTop } = event);
      onscroll?.(event);
    }
  })}
  tag={Tag.SCROLL_PANE}
  {...rest}
  bind:element
/>
