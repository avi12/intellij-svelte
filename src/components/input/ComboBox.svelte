<!--
@component
A drop-down that picks one item by index.

@example
<ComboBox items={["All", "Open"]} bind:selectedIndex />
-->
<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { ComboBoxProps } from "#src/components/widget/props/input.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedIndexEventSchema } from "#src/protocol/names/widget-events.js";

  let { selectedIndex = $bindable(0), onchange, ...rest }: ComboBoxProps = $props();
</script>

<Widget
  onchange={parsedHandler({
    schema: selectedIndexEventSchema,
    handler(event) {
      selectedIndex = event.selectedIndex;
      onchange?.(event);
    }
  })}
  {selectedIndex}
  tag={Tag.COMBO_BOX}
  {...rest}
/>
