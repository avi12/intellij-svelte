import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.thememini",
    name: "Dusk Theme",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A theme with a background picture, recoloured icons and its own editor scheme, with intellij-svelte",
    version: "0.0.1"
  }
});
