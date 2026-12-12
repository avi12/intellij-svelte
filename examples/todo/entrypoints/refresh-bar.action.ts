import { ActionGroup, defineAction } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export const action = defineAction({
  text: "Sync",
  description: "A button in the top bar",
  group: ActionGroup.MAIN_TOOLBAR,
  icon: "AllIcons.Actions.Refresh",
  run() {
    new Notification("Top bar", { body: "Synced" });
  }
});
