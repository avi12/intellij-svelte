import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.commitguard",
    name: "Commit Guard",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Checks commit messages and stops leftover debugging code before it is committed",
    version: "0.0.1"
  }
});
