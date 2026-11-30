import { bridge, currentProject } from "intellij-svelte/bridge";
import { FileEditorManager } from "intellij-svelte/bridge/types";
import type { VirtualFile } from "intellij-svelte/bridge/types";
import { defineAction } from "intellij-svelte/entrypoints";

// ProjectRootManager is a service no extension point reaches, so the metadata model has no typings for it yet:
// this is how any class is called by name, with the shape of what it answers written by hand.
interface ProjectRootManager {
  getContentRoots(): Promise<VirtualFile[]>;
}

const PROJECT_ROOT_MANAGER = "com.intellij.openapi.roots.ProjectRootManager";

export const action = defineAction({
  text: "Show Content Roots",
  description: "Lists the project's content roots and its open files in a notification, through the bridge",
  async run() {
    const project = await currentProject();
    // One round trip for all of it: the calls are recorded, chained on each other's results, and sent together
    const [roots, open] = await bridge.batch(builder => {
      const rootManager = builder.call<ProjectRootManager>({
        kind: "static",
        class: PROJECT_ROOT_MANAGER,
        member: "getInstance",
        args: [project]
      });
      const manager = builder(FileEditorManager).getInstance(project);
      return [rootManager.getContentRoots(), manager.getOpenFiles()];
    });
    const paths = await Promise.all(roots.map(root => root.getPath()));
    const names = await Promise.all(open.map(file => file.getName()));
    new Notification("Content roots", {
      body: `${paths.join("\n")}\n\nOpen: ${names.join(", ") || "nothing"}`
    });
  }
});
