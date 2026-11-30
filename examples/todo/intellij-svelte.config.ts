import { defineConfig } from "intellij-svelte/entrypoints";

export const config = defineConfig({
  manifest: {
    id: "com.avi12.todo",
    name: "Svelte Todo",
    vendor: {
      name: "Avi",
      url: "https://avi12.com"
    },
    description: "A todo list in a tool window, written in Svelte with intellij-svelte",
    version: "0.0.1"
  },
  // A submenu of the Tools menu that holds the plugin's actions
  actionGroups: [
    {
      id: "todo",
      text: "Todo"
    }
  ]
});

// From here on an action's `group` is checked against the groups above
declare module "intellij-svelte/entrypoints" {
  interface Register {
    config: typeof config;
  }
}
