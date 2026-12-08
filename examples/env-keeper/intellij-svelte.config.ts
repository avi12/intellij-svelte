import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.envkeeper",
    name: "Env Keeper",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "Keeps .env files in step with .env.example: completion, hover, checks and a table editor",
    version: "0.0.1"
  }
});
