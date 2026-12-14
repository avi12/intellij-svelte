import { defineCommand } from "intellij-svelte/entrypoints";
import { sidePanel } from "intellij-svelte/web-apis";

import { startScript } from "./shared/runner.ts";
import { settings } from "./shared/settings.ts";

export default defineCommand({
  title: "Run Last Script",
  description: "Runs the package.json script that ran last",
  shortcut: "Ctrl+Alt+Shift+R",
  icon: "AllIcons.Actions.Rerun",
  async run() {
    await sidePanel.open({ id: "Script Deck" });
    const { lastScript } = settings.get();
    if (lastScript !== "") {
      await startScript(lastScript);
    }
  }
});
