import { defineCodeStyle } from "intellij-svelte/entrypoints";

const RIGHT_MARGIN = 100;

export default defineCodeStyle({
  filePatterns: ["*.md"],
  tabWidth: 2,
  useTabs: false,
  rightMargin: RIGHT_MARGIN
});
