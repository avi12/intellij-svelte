import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.cosmetics",
    name: "Cosmetics",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "File icons, tab colours, project view badges, gutter icons and a styled notification, with intellij-svelte",
    version: "0.0.1"
  }
});
