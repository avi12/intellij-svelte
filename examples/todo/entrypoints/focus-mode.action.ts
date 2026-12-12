import { ActionGroup, defineAction } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export const action = defineAction({
  text: "Focus Mode",
  description: "A toggle in the top bar: the icon is a picture of text, drawn by the host",
  group: ActionGroup.MAIN_TOOLBAR,
  icon: {
    text: "F",
    fontFamily: "Inter"
  },
  isToggle: true,
  run({ isSelected }) {
    new Notification("Top bar", { body: isSelected ? "Focus on" : "Focus off" });
  }
});
