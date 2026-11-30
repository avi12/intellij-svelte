import { defineEditorTabs } from "intellij-svelte/entrypoints";

export const tabs = defineEditorTabs({
  "*.test.*": "#2e7d32",
  "*.generated.*": {
    color: "#8d6e63",
    tooltip: "Generated: do not edit by hand"
  }
});
