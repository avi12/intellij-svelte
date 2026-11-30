<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Walkthrough",
    anchor: ToolWindowAnchor.RIGHT
  });
</script>

<script lang="ts">
  import { Button, Label, Panel, WebView } from "intellij-svelte/components";
  import { readProjectInfo } from "intellij-svelte/ide";

  let view: WebView | undefined = $state();
  let page = $state("");
  let heard = $state("nothing yet");
  let sent = $state(0);

  // The page is a folder of the opened project (this example's own, under `intellij-svelte dev`): its index.html is shown
  async function findPage() {
    const { basePath } = await readProjectInfo();
    page = basePath ? `${basePath}/page` : "";
  }

  function send() {
    sent += 1;
    view?.postMessage({
      type: "count",
      count: sent
    });
  }

  void findPage();
</script>

<Panel class="walkthrough">
  <Panel class="walkthrough-bar">
    <Button onclick={send}>Send to the page</Button>
    <Label>The page said: {heard}</Label>
  </Panel>
  {#if page}
    <WebView bind:this={view} class="walkthrough-grow" onmessage={({ data }) => heard = JSON.stringify(data)} src={page} />
  {:else}
    <Label class="walkthrough-grow">Open a project folder that holds page/index.html</Label>
  {/if}
</Panel>

<style>
  .walkthrough {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
  }

  .walkthrough-bar {
    display: flex;
    gap: 8px;
  }

  .walkthrough-grow {
    flex: 1;
  }
</style>
