<script lang="ts">
  import { WebView } from "#src/components/index.js";

  let view: WebView;
</script>

<WebView
  bind:this={view}
  assetsRoot="C:/pages"
  isAutoHeight
  onmessage={({ data }) => view.postMessage({ echo: data })}
  src="C:/pages/index.html"
/>
