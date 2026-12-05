import { defineFormatter } from "intellij-svelte/entrypoints";

/** Trims the ends of lines and leaves one line break at the end of the note. */
export const formatter = defineFormatter({
  filePatterns: ["*.md"],
  name: "Tidy notes",
  run: ({ text }) => `${text.replaceAll(/[ \t]+$/gmu, "").trimEnd()}\n`,
  formatRange: ({ text, start, end }) => text.slice(start, end).replaceAll(/[ \t]+$/gmu, "")
});
