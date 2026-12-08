<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Script Deck",
    anchor: ToolWindowAnchor.RIGHT,
    icon: "AllIcons.Actions.Execute"
  });
</script>

<script lang="ts">
  import { Button, Label, List, Panel, SearchField, TextArea } from "intellij-svelte/components";

  import { followScripts } from "./shared/follow-scripts.ts";
  import { run, RunStatus, startScript, stopScript } from "./shared/runner.ts";
  import ScriptRow from "./shared/ScriptRow.svelte";
  import { matching } from "./shared/scripts.ts";
  import type { Script } from "./shared/scripts.ts";

  let scripts = $state<Script[]>([]);
  let query = $state("");
  let selectedIndex = $state(-1);
  const shown = $derived(
    matching({
      scripts,
      query
    })
  );
  const selected = $derived(shown[selectedIndex]);
  const isRunning = $derived($run.status === RunStatus.RUNNING);

  const lastRun = $derived($run.name ? `${$run.name}: ${$run.status}` : "Nothing ran yet");

  $effect(() => followScripts(found => (scripts = found)));

  function startSelected() {
    if (selected) {
      void startScript(selected.name);
    }
  }
</script>

<Panel class="deck">
  <SearchField placeholder="Filter scripts" bind:value={query} />
  <List class="scripts" items={shown.map(({ name }) => name)} onactivate={startSelected} bind:selectedIndex>
    {#snippet row({ index })}
      <ScriptRow script={shown[index]} />
    {/snippet}
  </List>
  <Panel class="bar">
    <Label class={["status", $run.status]}>{lastRun}</Label>
    <Button isDefault isEnabled={selected !== undefined && !isRunning} onclick={startSelected}>Run</Button>
    <Button isEnabled={isRunning} onclick={stopScript}>Stop</Button>
  </Panel>
  <TextArea class="output" value={$run.output} />
</Panel>

<style>
  .deck {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
  }

  .scripts {
    flex: 1;
  }

  .bar {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .status {
    flex: 1;

    &.passed {
      color: light-dark(#1a7f37, #57ab5a);
    }

    &.failed {
      color: light-dark(#cf222e, #f47067);
    }
  }

  .output {
    flex: 1;
    font-family: monospace;
  }
</style>
