<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Commit Guard",
    anchor: ToolWindowAnchor.RIGHT,
    icon: "AllIcons.Actions.Commit"
  });
</script>

<script lang="ts">
  import { Button, Label, Panel, TextField } from "intellij-svelte/components";
  import { clipboard } from "intellij-svelte/web-apis";

  import Chips from "./shared/Chips.svelte";
  import { COMMIT_TYPES, messageProblem } from "./shared/rules.ts";

  let type = $state("feat");
  let scope = $state("");
  let summary = $state("");
  const message = $derived(`${type}${scope.trim() ? `(${scope.trim()})` : ""}: ${summary.trim()}`);
  const problem = $derived(messageProblem(message));
  const verdict = $derived(summary.trim() === "" ? "Say what changed" : (problem ?? "Ready to commit"));
</script>

<Panel class="composer">
  <Chips options={COMMIT_TYPES} bind:value={type} />
  <TextField placeholder="Scope (optional)" bind:value={scope} />
  <TextField placeholder="What changed" bind:value={summary} />
  <Label class={["preview", { valid: problem === null }]} isBold>{message}</Label>
  <Label>{verdict}</Label>
  <Button isEnabled={problem === null} onclick={() => clipboard.writeText(message)}>Copy message</Button>
</Panel>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }

  .preview {
    padding: 8px;
    border-radius: 6px;
    background-color: light-dark(#f4f4f5, #393b40);
    font-family: monospace;

    &.valid {
      color: light-dark(#1a7f37, #57ab5a);
    }
  }
</style>
