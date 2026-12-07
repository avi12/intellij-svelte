import { defineExtension } from "intellij-svelte/entrypoints";

// A point of the bundled JavaScript plugin, which the descriptor depends on optionally
export const extension = defineExtension(
  "JavaScript.intentionAndInspectionFilter",
  {
    isSupportedInspection: inspectionToolId => inspectionToolId !== "JSUnusedLocalSymbols"
  },
  {
    attributes: {
      language: "JavaScript"
    }
  }
);
