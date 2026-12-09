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
  import { rowSelectionEventSchema } from "#src/protocol/names/widget-events.js";

  let {
    selectedIndex = $bindable(-1),
    selectedIndices = $bindable([]),
    multiple = false,
    onselect,
    onactivate,
    row,
    ...rest
  }: ListProps = $props();
</script>

<Widget
  onactivate={parsedHandler({
    schema: rowSelectionEventSchema,
    handler: event => onactivate?.(event)
  })}
  onselect={parsedHandler({
    schema: rowSelectionEventSchema,
    handler(event) {
      selectedIndex = event.selectedIndex;
      selectedIndices = event.selectedIndices;
      onselect?.(event);
    }
  })}
  {...multiple ? { multiple, selectedIndices: [...selectedIndices] } : { selectedIndex }}
  tag={Tag.LIST}
  {...rest}
>
  {#if row}
    {#each rest.items as item, index (index)}
      <Widget key={itemCellKey(index)} tag={Tag.CELL}>{@render row({ item, index })}</Widget>
    {/each}
  {/if}
</Widget>
