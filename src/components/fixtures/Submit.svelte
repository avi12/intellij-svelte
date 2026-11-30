<script lang="ts">
  import { TextArea } from "#src/components/index.js";

  let area = $state<ReturnType<typeof TextArea>>();
  let sent = $state("");
</script>

<TextArea
  bind:this={area}
  onsubmit={({ value }) => {
    sent = `sent ${value}`;
    area?.focus();
  }}
/>
<TextArea value={sent} />
