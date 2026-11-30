import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.bridgemini",
    name: "Svelte Bridge Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Calls the IDE's own classes from TypeScript, with no Kotlin: content roots and opened files",
    version: "0.0.1"
  }
});
