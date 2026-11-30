import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.extensionsmini",
    name: "Extensions Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "Three extension points of the IDE implemented in TypeScript: a startup activity, a status bar widget and a commit check",
    version: "0.0.1"
  }
});
