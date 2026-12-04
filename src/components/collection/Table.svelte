<!--
@component
The IDE's table.

@example
<Table columns={[{ id: "name", title: "Name", text: row => row.name }]} rows={files} bind:selectedIndex />
-->
<script generics="Row" lang="ts">
  import type { TableProps } from "#src/components/widget/props/collection.js";
  import { tableCellKey } from "#src/components/widget/cell-keys.js";
  import { parsedHandler } from "#src/components/widget/payload.js";
  import Widget from "#src/components/widget/Widget.svelte";
  import { Tag } from "#src/protocol/names/tag.js";
  import { selectedIndexEventSchema } from "#src/protocol/names/widget-events.js";

  let { columns, rows, cell, selectedIndex = $bindable(-1), onselect, onactivate, ...rest }: TableProps<Row> = $props();

  const heads = $derived(
    columns.map(({ id, title, width }) => ({
      id,
      title,
      ...(width === undefined ? {} : { width }) 
    }))
  );
  const values = $derived(cell ? undefined : rows.map(row => columns.map(column => column.text?.(row) ?? "")));
</script>

<Widget
  columns={heads}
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
  rowCount={rows.length}
  {selectedIndex}
  tag={Tag.TABLE}
  {values}
  {...rest}
>
  {#if cell}
    {#each rows as row, rowIndex (rowIndex)}
      {#each columns as column, columnIndex (column.id)}
        <Widget key={tableCellKey({ row: rowIndex, column: columnIndex })} tag={Tag.CELL}>
          {@render cell({ row, rowIndex, column, columnIndex })}
        </Widget>
      {/each}
    {/each}
  {/if}
</Widget>
