import { defineTypingRules } from "intellij-svelte/entrypoints";

export const typing = defineTypingRules({
  filePatterns: ["*.md"],
  autoClosingPairs: [
    {
      open: "**",
      close: "**"
    },
    {
      open: "[[",
      close: "]]"
    }
  ],
  replacements: [
    {
      typed: "->",
      insert: "→"
    }
  ],
  onEnterRules: [
    {
      beforeText: /^\s*> \S/u,
      appendText: "> "
    }
  ],
  triggerCharacters: [" "],
  // "TODO " typed at the start of a line becomes a task
  onTyped({ text, offset }) {
    const start = text.lastIndexOf("\n", offset - 1) + 1;
    return text.slice(start, offset) === "TODO "
      ? [
          {
            start,
            end: start,
            text: "- [ ] "
          }
        ]
      : null;
  }
});
