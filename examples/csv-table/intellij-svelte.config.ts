import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.csvtable",
    name: "Svelte CSV Table",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A table beside the text of a CSV file, written in Svelte with intellij-svelte",
    version: "0.0.1"
  }
});
