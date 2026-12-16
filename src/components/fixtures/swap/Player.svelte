<script lang="ts">
  import Wrapped from "#src/components/fixtures/swap/Wrapped.svelte";

  const { onrewind }: { onrewind: () => void } = $props();
</script>

<Wrapped label="rewind" onclick={onrewind} />
<Wrapped label="pause" onclick={() => undefined} />
