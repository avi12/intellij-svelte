<script lang="ts">
  import { Label } from "#src/components/index.js";

  const { text }: { text: string } = $props();
</script>

<Label>{text}</Label>
