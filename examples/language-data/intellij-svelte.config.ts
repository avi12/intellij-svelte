import { defineConfig } from "intellij-svelte/entrypoints";

// A plugin with no code at all: a language, a live template and a keymap, each a file of this folder the config
// points at, and a theme written in TypeScript (entrypoints/dusk.theme.ts).
export const config = defineConfig({
  manifest: {
    id: "com.avi12.languagedata",
    name: "Toy Language",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A toy language, a theme, a live template and a keymap, declared with intellij-svelte and no code",
    version: "0.0.1"
  },
  languages: [
    {
      id: "Toy",
      fileExtensions: ["toy"],
      icon: "icons/toy.svg",
      lineComment: "#",
      blockComment: ["/*", "*/"],
      textMateGrammar: "syntaxes/toy.tmLanguage.json"
    }
  ],
  resources: ["liveTemplates", "keymaps"],
  declarative: {
    changeNotes: "The first version",
    extensions: {
      "com.intellij.defaultLiveTemplates": [{ file: "/liveTemplates/Toy.xml" }],
      "com.intellij.bundledKeymap": [{ file: "Toy.xml" }]
    }
  }
});
