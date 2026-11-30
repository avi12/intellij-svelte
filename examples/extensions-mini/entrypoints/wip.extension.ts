import { defineExtension } from "intellij-svelte/entrypoints";

const WIP = /\bwip\b/iu;

// A pre-commit check: answering a reason stops the commit and shows it, answering null lets it through.
export const extension = defineExtension("com.intellij.checkinHandlerFactory", {
  beforeCheckin: ({ commitMessage }) =>
    WIP.test(commitMessage) ? "The commit message says WIP: finish the work or reword it" : null
});
