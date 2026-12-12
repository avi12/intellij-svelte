import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.terminalmini",
    name: "Svelte Terminal",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Sends the selected code to a Claude tab of the Terminal tool window, written with intellij-svelte",
    version: "0.0.1"
  }
});
