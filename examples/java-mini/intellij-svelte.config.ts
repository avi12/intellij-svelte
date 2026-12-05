import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.javamini",
    name: "Svelte Java Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Calls a Maven library and the plugin's own Java and Kotlin classes from TypeScript",
    version: "0.0.1"
  },
  java: {
    dependencies: ["org.apache.commons:commons-text:1.15.0"],
    sources: "java"
  }
});
