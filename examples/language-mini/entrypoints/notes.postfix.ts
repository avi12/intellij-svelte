import { definePostfixTemplates } from "intellij-svelte/entrypoints";

export const postfix = definePostfixTemplates({
  filePatterns: ["*.md"],
  languages: ["Markdown"],
  templates: {
    bold: {
      example: "**expr**",
      description: "Wraps the word in bold",
      run: ({ expression }) => `**${expression}**`
    },
    link: {
      example: "[expr]()",
      description: "Makes the word the text of a link, with the caret in its address",
      run: ({ expression }) => ({
        text: `[${expression}]()`,
        caret: expression.length + "[](".length
      })
    }
  }
});
