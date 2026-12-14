import { defineConfig } from "intellij-svelte/entrypoints";

export default defineConfig({
  manifest: {
    id: "local.hello",
    name: "Hello",
    vendor: {
      name: "Your Name"
    },
    description: "Hello, written in Svelte with intellij-svelte",
    version: "0.0.1"
  }
});
