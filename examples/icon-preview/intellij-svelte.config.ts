import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.iconpreview",
    name: "Icon Preview",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description:
      "Shows the icon or the image a string names right beside it, in any file: AllIcons names, local paths and https links to SVG and raster images",
    version: "0.0.1"
  }
});
