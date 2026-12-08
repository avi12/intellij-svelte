import { defineIndex } from "intellij-svelte/entrypoints";

// Every variable the project documents, found without opening a file: queryIndex("env-keys")
export const index = defineIndex({
  filePatterns: [".env.example"],
  entries: [{ pattern: /^(?:export +)?(?<key>[A-Za-z_]\w*) *=/m }]
});
