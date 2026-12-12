import { defineAction } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export const action = defineAction({
  text: "About",
  description: "An item of the dropdown the config declares",
  group: "todo-bar-more",
  run() {
    new Notification("Top bar", { body: "A button, a toggle, a dropdown and a widget" });
  }
});
