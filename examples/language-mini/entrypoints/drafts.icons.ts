import { defineIconProvider } from "intellij-svelte/entrypoints";

export const icons = defineIconProvider({
  filePatterns: ["*.md"],
  run: ({ name }) => (name.startsWith("draft") ? "AllIcons.General.TodoDefault" : null)
});
