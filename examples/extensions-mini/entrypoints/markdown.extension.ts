import { defineExtension } from "intellij-svelte/entrypoints";

// A point of the bundled Markdown plugin: the build depends on it optionally and compiles against it
export const extension = defineExtension("org.intellij.markdown.frontMatterFoldingPolicy", {
  isFoldable: () => true
});
