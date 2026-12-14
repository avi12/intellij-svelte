<script lang="ts" module>
  import { defineEditor, EditorPlacement } from "intellij-svelte/entrypoints";

  import { ENV_FILE_PATTERNS } from "./shared/env-files.ts";

  export const entrypoint = defineEditor({
    title: "Variables",
    filePatterns: ENV_FILE_PATTERNS,
    placement: EditorPlacement.BESIDE
  });
</script>

<script lang="ts">
  import { Button, CheckBox, Label, Panel, Table } from "intellij-svelte/components";
  import type { EditorProps } from "intellij-svelte/entrypoints";
  import { applyEdits } from "intellij-svelte/ide";

  import { appendMissing, entriesOf, missingFrom, shownValue } from "./shared/dotenv.ts";
  import { readExampleBeside } from "./shared/example-file.ts";
  import { settings } from "./shared/settings.ts";

  let { document }: EditorProps = $props();

  let example = $state("");
  $effect(() => {
    void readExampleBeside(document.path).then(text => (example = text ?? ""));
  });

  const entries = $derived(entriesOf(document.text));
  const missing = $derived(
    missingFrom({
      text: document.text,
      example
    })
  );
  const summary = $derived(missing.length === 0 ? "Up to date with .env.example" : `${missing.length} missing`);
  const columns = $derived([
    {
      id: "key",
      title: "Variable",
      text: ({ key }: { key: string; value: string }) => key
    },
    {
      id: "value",
      title: "Value",
      text: ({ value }: { key: string; value: string }) =>
        shownValue({
          value,
          isMasked: $settings.isMasking
        })
    }
  ]);

  function addMissing() {
    return applyEdits({
      path: document.path,
      version: document.version,
      commandName: "Add missing variables",
      edits: [
        appendMissing({
          text: document.text,
          example
        })
      ]
    });
  }
</script>

<Panel class="variables">
  <Panel class="bar">
    <Label class={["status", { drifted: missing.length > 0 }]} isBold>
      {summary}
    </Label>
    <CheckBox bind:isSelected={$settings.isMasking}>Hide values</CheckBox>
    <Button isEnabled={missing.length > 0} onclick={addMissing}>Add missing</Button>
  </Panel>
  <Table class="grow" {columns} rows={entries} />
</Panel>

<style>
  .variables {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }

  .bar {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .status {
    flex: 1;
    color: light-dark(#1a7f37, #57ab5a);

    &.drifted {
      color: light-dark(#9a6700, #d9a62b);
    }
  }

  .grow {
    flex: 1;
  }
</style>
