import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "local.gpu",
    name: "WebGPU",
    vendor: {
      name: "Your Name"
    },
    description: "A triangle your GPU draws in a tool window with standard WebGPU, without a browser",
    version: "0.0.1"
  }
});
