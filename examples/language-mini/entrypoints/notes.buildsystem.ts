import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { defineBuildSystem } from "intellij-svelte/entrypoints";

interface NotesFile {
  name: string;
  folders: string[];
}

/** A folder with a `notes.project.json` is imported as a project: one module per folder the file lists. */
export const buildSystem = defineBuildSystem({
  name: "Notes",
  projectFile: "notes.project.json",
  async resolve({ projectPath }) {
    const text = await readFile(join(projectPath, "notes.project.json"), "utf8");
    const { name, folders }: NotesFile = JSON.parse(text);
    return {
      name,
      modules: folders.map(folder => ({
        name: folder,
        path: folder,
        contentRoots: [
          {
            path: folder,
            sources: [folder]
          }
        ]
      })),
      tasks: [
        {
          name: "count",
          description: "Counts the notes",
          group: "notes"
        }
      ]
    };
  }
});
