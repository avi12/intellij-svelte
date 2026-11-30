import { defineTheme } from "intellij-svelte/entrypoints";
import { FontStyle } from "intellij-svelte/enums";

// No isDark: this one file makes "Toy Dusk Light" and "Toy Dusk Dark", each taking its side of every light-dark().
export const theme = defineTheme({
  name: "Toy Dusk",
  colors: {
    accent: "light-dark(#3574f0, #5b7fd6)",
    selection: "light-dark(#a6c8ff, #3d4b6b)"
  },
  ui: {
    "*": {
      selectionBackground: "selection",
      selectionForeground: "light-dark(#000000, #ffffff)"
    },
    "Button.default.startBackground": "accent",
    "Button.default.endBackground": "accent",
    "ProgressBar.progressColor": "accent"
  },
  editorScheme: {
    colors: {
      SELECTION_BACKGROUND: "selection"
    },
    attributes: {
      DEFAULT_KEYWORD: {
        foreground: "accent",
        fontStyle: FontStyle.BOLD
      },
      ERRORS_ATTRIBUTES: {
        effects: {
          wave: "light-dark(#d93025, #ff6b68)"
        }
      }
    }
  }
});
