import { defineTheme } from "intellij-svelte/entrypoints";
import { ThemeParent } from "intellij-svelte/enums";

export const theme = defineTheme({
  name: "Dusk",
  isDark: true,
  parent: ThemeParent.ISLANDS_DARK,
  editorScheme: "schemes/night.xml",
  colors: {
    accent: "#548af7",
    panel: "#1b1d27"
  },
  ui: {
    "ToolWindow.background": "panel",
    "ProgressBar.progressColor": "accent"
  },
  background: {
    image: "images/hills.png"
  },
  iconColors: {
    "Actions.Blue": "accent"
  },
  icons: {
    "/actions/compile.svg": "icons/factory.svg"
  }
});
