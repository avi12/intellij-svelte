import { defineFileIcons } from "intellij-svelte/entrypoints";

// The first matching pattern wins. An image is copied into the plugin, and icons/toy_dark.svg is used in dark themes.
export const icons = defineFileIcons({
  "*.toy": "icons/toy.svg",
  "Dockerfile*": "AllIcons.FileTypes.Text"
});
