<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "Todo",
    anchor: ToolWindowAnchor.RIGHT
  });
</script>

<script lang="ts">
  import { Button, CheckBox, Label, Panel, ProgressBar, ScrollPane, TextField } from "intellij-svelte/components";
  import { z } from "zod";

  import "./shared/shared.css";
  import { settings } from "./shared/settings.ts";

  const STORAGE_KEY = "todos";
  const todosSchema = z.array(
    z.object({
      id: z.number(),
      text: z.string(),
      isDone: z.boolean()
    })
  );

  const parsed = todosSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  let todos = $state(parsed.success ? parsed.data : []);
  let draft = $state("");
  const remaining = $derived(todos.filter(todo => !todo.isDone).length);
  const doneShare = $derived(todos.length === 0 ? 0 : (todos.length - remaining) / todos.length);
  const shown = $derived(todos.filter(todo => $settings.isShowingDone || !todo.isDone));

  $effect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)));

  function add() {
    const text = draft.trim();
    if (!text) {
      return;
    }

    todos.push({
      id: Date.now(),
      text,
      isDone: false
    });
    draft = "";
  }
</script>

<Panel class="todo">
  <Panel class="bar">
    <TextField class="grow" onsubmit={add} placeholder="What needs doing" bind:value={draft} />
    <Button class="add" isEnabled={draft.trim().length > 0} onclick={add}>Add</Button>
  </Panel>
  <ProgressBar class={["progress", { done: doneShare === 1 }]} value={doneShare} />
  <ScrollPane class="grow">
    <Panel class="todo-list">
      {#each shown as todo (todo.id)}
        <CheckBox bind:isSelected={todo.isDone}>{todo.text}</CheckBox>
      {/each}
    </Panel>
  </ScrollPane>
  <Panel class="bar">
    <Label class="grow">{remaining} left</Label>
    <Button
      onclick={() => {
        const cleared = todos.length - remaining;
        todos = todos.filter(todo => !todo.isDone);
        new Notification("Todo", { body: `Cleared ${cleared} done` });
      }}
    >Clear done</Button>
  </Panel>
</Panel>

<style>
  .progress {
    height: 6px;
    border-radius: 3px;
    background-color: light-dark(#e4e4e7, #3f3f46);
    accent-color: #4f8cff;

    &.done {
      accent-color: #22c55e;
    }
  }

  .add {
    padding: 4px 12px;
    border-radius: 6px;
    background-color: #4f8cff;
    color: #ffffff;

    &:hover {
      background-color: #3b78eb;
    }

    &:active {
      background-color: #2f66d0;
    }

    &:disabled {
      background-color: light-dark(#d4d4d8, #52525b);
      color: light-dark(#71717a, #a1a1aa);
    }
  }

  /* Scoped to this file, as in Svelte; nesting and :global work as on the web */
  .todo {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background-color: light-dark(#ffffff, #2b2d30);

    @media (width < 400px) {
      padding: calc(12px / 2);
    }

    & .todo-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
  }
</style>
