import { ActionGroup, defineConfig } from "intellij-svelte/entrypoints";

const config = defineConfig({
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
  // Messages in chrome.i18n shape: _locales/<locale>/messages.json, `__MSG_name__` in what the manifest shows
  i18n: {
    defaultLocale: "en"
  },
  // A submenu of the Tools menu that holds the plugin's actions
  actionGroups: [
    {
      id: "todo",
      text: "__MSG_menuTodo__"
    },
    // A dropdown of the top bar
    {
      id: "todo-bar-more",
      text: "More",
      parent: ActionGroup.MAIN_TOOLBAR
    }
  ]
});

export default config;

// From here on an action's `group` is checked against the groups above
declare module "intellij-svelte/entrypoints" {
  interface Register {
    config: typeof config;
  }
}
