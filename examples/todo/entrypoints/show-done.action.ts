import { defineAction } from "intellij-svelte/entrypoints";

import { settings } from "./shared/settings.ts";

export const action = defineAction({
  text: "__MSG_showDone__",
  description: "Shows or hides the todos that are done",
  group: "todo",
  isToggle: true,
  run({ isSelected }) {
    settings.set({ isShowingDone: isSelected ?? true });
  }
});
