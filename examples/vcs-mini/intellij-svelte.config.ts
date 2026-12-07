import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.vcsmini",
    name: "Snapshots VCS",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "A tiny version control that keeps committed files in a .snapshots folder, written with intellij-svelte",
    version: "0.0.1"
  }
});
