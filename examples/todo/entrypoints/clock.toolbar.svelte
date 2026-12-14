<script lang="ts" module>
  import { defineToolbarItem, ToolbarPlacement } from "intellij-svelte/entrypoints";

  export const entrypoint = defineToolbarItem({
    placement: ToolbarPlacement.CENTER,
    title: "Clock" 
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
