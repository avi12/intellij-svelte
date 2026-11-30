<script lang="ts">
  import { NumberField, TextField } from "#src/components/index.js";

  let token = $state("");
  let rate = $state(1);
</script>

<TextField isPassword bind:value={token} />
<NumberField max={2} min={0.5} step={0.25} bind:value={rate} />
<TextField value={`${token.length}:${rate}`} />
