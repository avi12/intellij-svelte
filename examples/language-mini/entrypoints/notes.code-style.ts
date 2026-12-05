import { defineCodeStyle } from "intellij-svelte/entrypoints";

export const codeStyle = defineCodeStyle({
  filePatterns: ["*.md"],
  tabWidth: 2,
  useTabs: false,
  rightMargin: 100
});
