import { defineStatusBarItem } from "intellij-svelte/entrypoints";
import { sidePanel } from "intellij-svelte/web-apis";

import { run, RunStatus } from "./shared/runner.ts";

const statusBar = defineStatusBarItem({
  title: "Script Deck",
  text: "Scripts",
  onClick: () => sidePanel.open({ id: "Script Deck" })
});

export default statusBar;

run.subscribe(({ name, status }) => {
  statusBar.update({ text: status === RunStatus.IDLE ? "Scripts" : `${name}: ${status}` });
});
