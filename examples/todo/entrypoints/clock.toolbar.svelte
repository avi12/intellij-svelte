<script lang="ts" module>
  import { defineToolbarWidget, ToolbarPlacement } from "intellij-svelte/entrypoints";

  export const toolbar = defineToolbarWidget({
    placement: ToolbarPlacement.CENTER,
    text: "Clock" 
  });
</script>

<script lang="ts">
  let time = $state(new Date().toLocaleTimeString());

  $effect(() => {
    const timer = setInterval(() => {
      time = new Date().toLocaleTimeString();
    }, 1000);
    return () => clearInterval(timer);
  });
</script>

<span>{time}</span>
