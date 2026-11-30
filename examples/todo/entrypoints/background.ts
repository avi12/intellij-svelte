import { defineBackground } from "intellij-svelte/entrypoints";
import { actionId, setActionState } from "intellij-svelte/ide";

import { settings } from "./shared/settings.ts";

export const background = defineBackground(() => {
  console.error("todo plugin started");
  // The check mark of the toggle follows the setting, whoever changes it
  settings.subscribe(({ isShowingDone }) => {
    void setActionState({
      actionId: actionId("show-done"),
      isSelected: isShowingDone
    });
  });
});
