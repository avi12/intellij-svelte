import { defineAction } from "intellij-svelte/entrypoints";
import { sidePanel } from "intellij-svelte/web-apis";

import { startScript } from "./shared/runner.ts";
import { settings } from "./shared/settings.ts";

export const action = defineAction({
  text: "Run Last Script",
  description: "Runs the package.json script that ran last",
  shortcut: "control alt shift R",
  icon: "AllIcons.Actions.Rerun",
  async run() {
    await sidePanel.open({ id: "Script Deck" });
    const { lastScript } = settings.get();
    if (lastScript !== "") {
      await startScript(lastScript);
    }
  }
});
