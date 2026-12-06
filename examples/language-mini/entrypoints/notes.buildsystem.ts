import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { BUILD_TASK_GROUP, defineBuildSystem } from "intellij-svelte/entrypoints";

interface NotesFile {
  name: string;
  folders: string[];
}

async function readNotes(projectPath: string) {
  const text = await readFile(join(projectPath, "notes.project.json"), "utf8");
  const notes: NotesFile = JSON.parse(text);
  return notes;
}

/**
 * A folder with a `notes.project.json` is imported as a project: one module per folder the file lists, and a task
 * that counts their notes.
 */
export const buildSystem = defineBuildSystem({
  name: "Notes",
  projectFile: "notes.project.json",
  async resolve({ projectPath }) {
    const { name, folders } = await readNotes(projectPath);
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
        },
        {
          name: "check",
          description: "Checks each folder, side by side",
          // Build Project (Ctrl+F9) runs the tasks of this group
          group: BUILD_TASK_GROUP
        }
      ]
    };
  },
  async run({ projectPath, signal, write }) {
    const { folders } = await readNotes(projectPath);
    for (const folder of folders) {
      signal.throwIfAborted();
      const notes = await readdir(join(projectPath, folder));
      write(`${folder}: ${notes.length} notes\n`);
    }
  }
});
