import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.walkthroughmini",
    name: "Svelte Walkthrough Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "A web page in a tool window, and highlighted lines with a note under them, written with intellij-svelte",
    version: "0.0.1"
  }
});
