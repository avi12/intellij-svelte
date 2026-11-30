import { defineExtension } from "intellij-svelte/entrypoints";

// A project startup activity: `execute` suspends until this function is done, so it may take as long as it likes.
export const extension = defineExtension("com.intellij.postStartupActivity", {
  execute(project) {
    console.log(`Extensions Mini: ${project.name} is open at ${project.basePath ?? "nowhere"}`);
  }
});
