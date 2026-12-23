import { defineCommand } from "intellij-svelte/entrypoints";
import { allIndexKeys, CapabilityUnavailableError, queryIndex, setStatusBarMessage } from "intellij-svelte/ide";

export default defineCommand({
  title: "Count Headings",
  async run() {
    try {
      const [headings, occurrences] = await Promise.all([allIndexKeys("headings"), queryIndex("headings")]);
      await setStatusBarMessage(`${headings.length} different headings, ${occurrences.length} in all`);
    } catch (error) {
      if (!(error instanceof CapabilityUnavailableError)) {
        throw error;
      }

      await setStatusBarMessage("The headings were not counted: this project has no index");
    }
  }
});
