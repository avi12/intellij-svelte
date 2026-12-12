import { defineCompletion } from "intellij-svelte/entrypoints";

// `enrich: true` merges the icon, detail and documentation into the IDE's own row of the same label
export const completion = defineCompletion({
  filePatterns: ["*.md"],
  run: () =>
    ["details", "summary"].map(label => ({
      label,
      enrich: true,
      detail: "html",
      documentation: `<p><b>${label}</b></p><p>Shown by the IDE's own completion, with this text added</p>`
    }))
});
