import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.scriptdeck",
    name: "Script Deck",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Runs the scripts of package.json from a tool window, a shortcut or a run configuration",
    version: "0.0.1"
  }
});
