import { defineIndex } from "intellij-svelte/entrypoints";

/** Every Markdown heading of the project, found by its text without opening a file. */
export default defineIndex({
  filePatterns: ["*.md"],
  entries: [{ pattern: /^#{1,6} +(?<key>.*\S)/m }]
});
