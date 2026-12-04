import { defineBuildTool } from "intellij-svelte/entrypoints";

export const buildTool = defineBuildTool({
  name: "Todo Lists",
  settingsFiles: ["TODO.md"],
  reload: ({ projectPath }) => console.log(`reading the todo list of ${projectPath} again`)
});
