import { defineErrorReporter } from "intellij-svelte/entrypoints";

const ISSUES = "https://github.com/example/commit-guard/issues/new";

// The IDE's "Report" button for an error of this plugin opens a prefilled issue instead of sending anything itself
export const errorReporter = defineErrorReporter({
  title: "Open an Issue",
  privacyNotice: "Nothing is sent: the button opens a prefilled issue in your browser.",
  submit({ message, stack, comment, pluginVersion, ideVersion }) {
    const body = [comment, "```", stack, "```", `${pluginVersion} on ${ideVersion}`].join("\n");
    const url = `${ISSUES}?${new URLSearchParams({
      title: message,
      body
    }).toString()}`;
    return {
      url,
      message: "Open the issue to send it"
    };
  }
});
