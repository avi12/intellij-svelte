<!--
@component
A web page inside the plugin's view.

@example
<WebView html="<p>Hi</p>" isAutoHeight onmessage={event => console.log(event.data)} />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { WebViewProps } from "#src/components/widget/props/display.js";
  import { postToWebView } from "#src/components/widget/web-view-link.js";
  import { webViewMessageEventSchema, webViewUnavailableEventSchema } from "#src/protocol/areas/ui/web-view.js";
  import type { WebViewMessage } from "#src/protocol/areas/ui/web-view.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";

  const { onmessage, onunavailable, ...rest }: WebViewProps = $props();
  let element: unknown = $state.raw();
  const attributes = $derived({
    ...rest,
    onmessage: parsedHandler({
      schema: webViewMessageEventSchema,
      handler: event => onmessage?.(event)
    }),
    onunavailable: parsedHandler({
      schema: webViewUnavailableEventSchema,
      handler: event => onunavailable?.(event)
    })
  });

  /**
   * Sends data to the page, which hears it as a `message` event on `window`; reach it with `bind:this`.
   *
   * @example
   * let view: WebView;
   * <WebView bind:this={view} src={page} onmessage={({ data }) => view.postMessage({ echo: data })} />
   */
  // `object`: a plugin's own interfaces have no index signature, so the type checker does not take them for JSON.
  export function postMessage(data: WebViewMessage | object) {
    postToWebView({
      element,
      message: data
    });
  }
</script>

<Widget tag={Tag.WEB_VIEW} {...attributes} bind:element />
