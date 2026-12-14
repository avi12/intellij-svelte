import { defineCommand } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export default defineCommand({
  title: "About",
  description: "An item of the dropdown the config declares",
  menus: ["todo-bar-more"],
  run() {
    new Notification("Top bar", { body: "A button, a toggle, a dropdown and a widget" });
  }
});
