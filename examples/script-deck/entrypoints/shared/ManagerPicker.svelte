<script lang="ts">
  import { ComboBox } from "intellij-svelte/components";

  import { PACKAGE_MANAGERS } from "./scripts.ts";

  let { value = $bindable() }: { value: (typeof PACKAGE_MANAGERS)[number] } = $props();
</script>

<ComboBox
  items={PACKAGE_MANAGERS}
  onchange={({ selectedIndex }) => (value = PACKAGE_MANAGERS[selectedIndex] ?? value)}
  selectedIndex={PACKAGE_MANAGERS.indexOf(value)}
/>
