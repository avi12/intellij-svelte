import { readdir } from "node:fs/promises";
import { join } from "node:path";

import { defineTreeDecorator } from "intellij-svelte/entrypoints";

// The files of a folder whose names start with todo are grouped under one node
export const tree = defineTreeDecorator({
  filePatterns: ["*"],
  async children({ path, isDirectory }) {
    if (!isDirectory) {
      return null;
    }

    const todos = (await readdir(path)).filter(name => name.startsWith("todo"));
    return todos.length === 0
      ? null
      : [
          {
            label: "Todos",
            badge: String(todos.length),
            children: todos.map(name => ({ path: join(path, name) }))
          }
        ];
  }
});
