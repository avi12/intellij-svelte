import { ActionGroup, defineCommand } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export default defineCommand({
  title: "Sync",
  description: "A button in the top bar",
  menus: [ActionGroup.MAIN_TOOLBAR],
  icon: "AllIcons.Actions.Refresh",
  run() {
    new Notification("Top bar", { body: "Synced" });
  }
});
