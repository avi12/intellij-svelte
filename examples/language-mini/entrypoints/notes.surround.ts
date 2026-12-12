import { defineSurround } from "intellij-svelte/entrypoints";

// Ctrl+Alt+T over a selection in a note offers "Surround with <Callout>" and "<Details>"
export const surround = defineSurround({
  filePatterns: ["*.md"],
  languages: ["Markdown"],
  components: () => [
    "Details",
    {
      name: "Callout",
      attributes: 'kind="note"',
      label: "Callout"
    }
  ]
});
