import { defineStatusBarWidget } from "intellij-svelte/entrypoints";
import { sidePanel } from "intellij-svelte/web-apis";

import { run, RunStatus } from "./shared/runner.ts";

export const statusBar = defineStatusBarWidget({
  displayName: "Script Deck",
  text: "Scripts",
  onClick: () => sidePanel.open({ id: "Script Deck" })
});

run.subscribe(({ name, status }) => {
  statusBar.update({ text: status === RunStatus.IDLE ? "Scripts" : `${name}: ${status}` });
});
