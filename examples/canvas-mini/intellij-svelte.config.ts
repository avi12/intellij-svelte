import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "local.canvas",
    name: "Canvas",
    vendor: {
      name: "Your Name"
    },
    description: "A native canvas in a tool window, painted by the IDE without a browser",
    version: "0.0.1"
  }
});
