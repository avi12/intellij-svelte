<script lang="ts" module>
  import { defineEditor, EditorPlacement } from "intellij-svelte/entrypoints";

  export const entrypoint = defineEditor({
    title: "Table",
    filePatterns: ["*.csv"],
    placement: EditorPlacement.BESIDE
  });
</script>

<script lang="ts">
  import { Button, Label, Panel } from "intellij-svelte/components";
  import type { EditorProps } from "intellij-svelte/entrypoints";
  import { applyEdits } from "intellij-svelte/ide";

  import { appendedRow, rowsOf } from "./shared/csv.ts";

  let { document }: EditorProps = $props();
  const rows = $derived(rowsOf(document.text));

  function addRow() {
    return applyEdits({
      path: document.path,
      version: document.version,
      commandName: "Add row",
      edits: [appendedRow(document.text)]
    });
  }
</script>

<Panel class="table">
  <Button onclick={addRow}>Add row</Button>
  {#each rows as cells, iRow (iRow)}
    <Panel class="row">
      {#each cells as cell, iCell (iCell)}
        <Label class="cell" isBold={iRow === 0}>{cell}</Label>
      {/each}
    </Panel>
  {/each}
</Panel>

<style>
  .table {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px;
  }

  .row {
    display: flex;
    gap: 12px;
  }

  .cell {
    flex: 1;
  }
</style>
