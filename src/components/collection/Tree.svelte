<!--
@component
The IDE's tree.

@example
<Tree nodes={[{ id: "src", children: [{ id: "src/a.ts" }] }]} bind:selectedId />
-->
<script lang="ts">
  import type { TreeProps } from "#src/components/widget/props/collection.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import { flattenTree, wireTree } from "#src/components/widget/tree-nodes.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { nodeSelectionEventSchema } from "#src/protocol/names/widget-events.js";

  let {
    nodes,
    node,
    selectedId = $bindable(null),
    selectedIds = $bindable([]),
    multiple = false,
    onselect,
    onactivate,
    ...rest
  }: TreeProps = $props();
</script>

<Widget
  nodes={wireTree(nodes)}
  onactivate={parsedHandler({
    schema: nodeSelectionEventSchema,
    handler: event => onactivate?.(event)
  })}
  onselect={parsedHandler({
    schema: nodeSelectionEventSchema,
    handler(event) {
      selectedId = event.id;
      selectedIds = event.selectedIds;
      onselect?.(event);
    }
  })}
  {...multiple ? { multiple, selectedIds: [...selectedIds] } : { selectedId }}
  tag={Tag.TREE}
  {...rest}
>
  {#if node}
    {#each flattenTree(nodes) as entry (entry.id)}
      <Widget key={entry.id} tag={Tag.CELL}>{@render node(entry)}</Widget>
    {/each}
  {/if}
</Widget>
