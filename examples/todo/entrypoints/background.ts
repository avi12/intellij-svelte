import { defineBackground } from "intellij-svelte/entrypoints";
import { action } from "intellij-svelte/web-apis";

import { settings } from "./shared/settings.ts";

export default defineBackground(() => {
  console.error("todo plugin started");
  // The check mark of the toggle follows the setting, whoever changes it
  settings.subscribe(({ isShowingDone }) => {
    void action.setSelected({
      name: "show-done",
      isSelected: isShowingDone
    });
  });
});
