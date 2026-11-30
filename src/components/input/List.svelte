<script lang="ts">
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { ListProps } from "#src/components/widget/props.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedIndexEventSchema } from "#src/protocol/names/widget-events.js";

  let { selectedIndex = $bindable(-1), onselect, onactivate, ...rest }: ListProps = $props();
</script>

<Widget
  onactivate={parsedHandler({
    schema: selectedIndexEventSchema,
    handler: event => onactivate?.(event)
  })}
  onselect={parsedHandler({
    schema: selectedIndexEventSchema,
    handler(event) {
      selectedIndex = event.selectedIndex;
      onselect?.(event);
    }
  })}
  {selectedIndex}
  tag={Tag.LIST}
  {...rest}
/>
