import { defineIconProvider } from "intellij-svelte/entrypoints";

export default defineIconProvider({
  filePatterns: ["*.md"],
  run: ({ name }) => (name.startsWith("draft") ? "AllIcons.General.TodoDefault" : null)
});
