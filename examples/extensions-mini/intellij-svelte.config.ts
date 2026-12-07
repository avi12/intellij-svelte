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
      "Extension points of the IDE implemented in TypeScript: a startup activity, a status bar widget, a commit check, and one each of the JavaScript and Markdown plugins",
    version: "0.0.1"
  }
});
