import { defineHover } from "intellij-svelte/entrypoints";
import { defineSymbolDocs, SymbolKind } from "intellij-svelte/language";

// One source of documentation: the hover reads it, and the same text can feed a completion row
export const docs = defineSymbolDocs({
  symbols: [
    {
      kind: SymbolKind.MARKUP_TAG,
      name: "Callout",
      description: "A boxed remark in a note.",
      url: "https://example.com/notes/callout",
      label: "Notes reference"
    },
    {
      kind: SymbolKind.MARKUP_TAG,
      name: "details",
      description: "A disclosure widget the reader opens."
    }
  ]
});

export const hover = defineHover({
  filePatterns: ["*.md"],
  run: ({ text, path, offset }) =>
    docs.hover({
      text,
      path,
      offset
    })
});
