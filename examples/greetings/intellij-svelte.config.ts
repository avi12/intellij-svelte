import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.greetings",
    name: "Svelte Greetings",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "An extension point of its own that other plugins implement, written with intellij-svelte",
    version: "0.0.1"
  }
});
