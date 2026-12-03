import { defineAction } from "intellij-svelte/entrypoints";
import { replaceSelection } from "intellij-svelte/ide";

export const action = defineAction({
  text: "__MSG_insertTodos__",
  description: "Writes the open todos at the caret",
  group: "todo",
  shortcut: ["control alt T", "control alt shift T"],
  async run({ path }) {
    if (path === null) {
      new Notification("Todo", { body: "Open a file to insert the todos into" });
      return;
    }

    const todos = localStorage.getItem("todos") ?? "[]";
    await replaceSelection(todos);
  }
});
