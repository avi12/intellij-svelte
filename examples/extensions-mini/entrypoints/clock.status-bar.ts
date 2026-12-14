import { defineStatusBarItem } from "intellij-svelte/entrypoints";
import { StatusBarAlignment, StatusBarPriority } from "intellij-svelte/enums";

const ONE_SECOND = 1000;

// A status bar widget: the text is pushed from here whenever it changes, and the status bar redraws at once.
const statusBar = defineStatusBarItem({
  title: "Extensions Mini Clock",
  alignment: StatusBarAlignment.POSITION,
  priority: StatusBarPriority.BEFORE,
  tooltip: "The time, from TypeScript"
});

export default statusBar;

function showTime() {
  statusBar.update({ text: new Date().toLocaleTimeString() });
}

showTime();
setInterval(showTime, ONE_SECOND);
