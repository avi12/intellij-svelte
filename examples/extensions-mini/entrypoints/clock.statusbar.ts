import { defineStatusBarWidget } from "intellij-svelte/entrypoints";
import { StatusBarAnchor, StatusBarPosition } from "intellij-svelte/enums";

const ONE_SECOND = 1000;

// A status bar widget: the text is pushed from here whenever it changes, and the status bar redraws at once.
export const statusBar = defineStatusBarWidget({
  displayName: "Extensions Mini Clock",
  anchor: StatusBarAnchor.POSITION,
  position: StatusBarPosition.BEFORE,
  tooltip: "The time, from TypeScript"
});

function showTime() {
  statusBar.update({ text: new Date().toLocaleTimeString() });
}

showTime();
setInterval(showTime, ONE_SECOND);
