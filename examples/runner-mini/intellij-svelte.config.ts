import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "local.runner-mini",
    name: "Runner Mini",
    vendor: {
      name: "Your Name"
    },
    description: "A run configuration that runs a script with Node, written with intellij-svelte",
    version: "0.0.1"
  }
});
