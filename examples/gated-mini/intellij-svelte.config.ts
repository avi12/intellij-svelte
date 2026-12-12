import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.gatedmini",
    name: "Gated Mini",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A hover that only exists in projects that depend on winui-svelte, in any workspace package",
    version: "0.0.1"
  },
  // Hidden in a project whose package.json files never name the package
  activeWhen: {
    dependsOn: "winui-svelte"
  }
});
