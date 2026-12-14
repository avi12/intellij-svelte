import { defineCommand } from "intellij-svelte/entrypoints";
import { allIndexKeys, queryIndex, setStatusBarMessage } from "intellij-svelte/ide";

export default defineCommand({
  title: "Count Headings",
  async run() {
    const headings = await allIndexKeys("headings");
    const occurrences = await queryIndex("headings");
    await setStatusBarMessage(`${headings.length} different headings, ${occurrences.length} in all`);
  }
});
