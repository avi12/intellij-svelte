import { defineInjection } from "intellij-svelte/entrypoints";

// regex`\d+` in a script is highlighted and checked as a regular expression
export const injection = defineInjection({
  into: {
    filePatterns: ["*.{ts,js}"],
    pattern: /\bregex`(?<code>[^`]*)`/u
  },
  language: "RegExp"
});
