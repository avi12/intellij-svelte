import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.themecss",
    name: "Dusk CSS Theme",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A light and a dark theme written in CSS, with intellij-svelte",
    version: "0.0.1"
  }
});
