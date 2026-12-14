import { defineCommand } from "intellij-svelte/entrypoints";
import { replaceSelection } from "intellij-svelte/ide";

export default defineCommand({
  title: "__MSG_insertTodos__",
  description: "Writes the open todos at the caret",
  menus: ["todo"],
  shortcut: ["Ctrl+Alt+T", "Ctrl+Alt+Shift+T"],
  async run({ path }) {
    if (path === null) {
      new Notification("Todo", { body: "Open a file to insert the todos into" });
      return;
    }

    const todos = localStorage.getItem("todos") ?? "[]";
    await replaceSelection(todos);
  }
});
