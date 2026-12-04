<!--
@component
A list of texts with selection and activation.

@example
<List items={names} bind:selectedIndex onactivate={({ selectedIndex }) => open(selectedIndex)} />
-->
<script lang="ts">
  import { itemCellKey } from "#src/components/widget/cell-keys.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import type { ListProps } from "#src/components/widget/props/collection.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedIndexEventSchema } from "#src/protocol/names/widget-events.js";

  let { selectedIndex = $bindable(-1), onselect, onactivate, row, ...rest }: ListProps = $props();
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
>
  {#if row}
    {#each rest.items as item, index (index)}
      <Widget key={itemCellKey(index)} tag={Tag.CELL}>{@render row({ item, index })}</Widget>
    {/each}
  {/if}
</Widget>
