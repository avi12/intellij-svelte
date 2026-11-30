<script lang="ts">
  import type { ClassValue } from "svelte/elements";

  import { Label, Panel } from "#src/components/index.js";

  const { class: className = "" }: { class?: ClassValue } = $props();
</script>

<Panel class={className}>
  <Label class="title">Child</Label>
</Panel>

<style>
  .title {
    gap: 9px;
  }
</style>
