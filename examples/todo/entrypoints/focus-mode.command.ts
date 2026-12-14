import { ActionGroup, defineCommand } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

export default defineCommand({
  title: "Focus Mode",
  description: "A toggle in the top bar: the icon is a picture of text, drawn by the host",
  menus: [ActionGroup.MAIN_TOOLBAR],
  icon: {
    text: "F",
    fontFamily: "Inter"
  },
  isToggle: true,
  run({ isSelected }) {
    new Notification("Top bar", { body: isSelected ? "Focus on" : "Focus off" });
  }
});
