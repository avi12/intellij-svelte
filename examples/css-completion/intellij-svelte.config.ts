import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.csscompletion",
    name: "Svelte Components CSS",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "Completion, documentation and inspections for the CSS of intellij-svelte components: the tag selectors, their parts and states, and the properties each component reads",
    version: "0.0.1"
  }
});
