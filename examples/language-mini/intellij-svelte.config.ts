import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.languagemini",
    name: "Language Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "One provider of each language and editor feature over Markdown files, written with intellij-svelte",
    version: "0.0.1"
  }
});
