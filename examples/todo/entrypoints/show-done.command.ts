import { defineCommand } from "intellij-svelte/entrypoints";

import { settings } from "./shared/settings.ts";

export default defineCommand({
  title: "__MSG_showDone__",
  description: "Shows or hides the todos that are done",
  menus: ["todo"],
  isToggle: true,
  run({ isSelected }) {
    settings.set({ isShowingDone: isSelected ?? true });
  }
});
