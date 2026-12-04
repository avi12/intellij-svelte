import { defineConfig } from "intellij-svelte/entrypoints";

import { calc } from "./grammars/calc.ts";

// A language with its own lexer, parser and syntax tree, and no Kotlin: highlighting, syntax errors, folding and
// the structure view all come from grammars/calc.ts.
export const config = defineConfig({
  manifest: {
    id: "com.avi12.languagegrammar",
    name: "Calc Language",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A small language with a grammar of its own, parsed by the IDE from a grammar written in TypeScript",
    version: "0.0.1"
  },
  languages: [
    {
      id: "Calc",
      fileExtensions: ["calc"],
      lineComment: "#",
      grammar: calc
    }
  ]
});
