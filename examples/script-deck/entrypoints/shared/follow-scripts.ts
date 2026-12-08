import { readFile } from "node:fs/promises";
import path from "node:path";

import { onDocumentChanged, readDocument, readProjectInfo } from "intellij-svelte/ide";

import { scriptsOf } from "./scripts.ts";

/** Reports the project's scripts now and as package.json is typed in; the returned function stops. */
export function followScripts(show: (scripts: ReturnType<typeof scriptsOf>) => void) {
  let stop: (() => void) | undefined;
  async function follow() {
    const { basePath } = await readProjectInfo();
    if (basePath === null) {
      return;
    }

    const manifest = path.join(basePath, "package.json").replaceAll("\\", "/");
    show(scriptsOf(await readFile(manifest, "utf8").catch(() => "")));
    stop = onDocumentChanged(async change => {
      if (change.path === manifest) {
        const document = await readDocument(manifest);
        show(scriptsOf(document?.text ?? ""));
      }
    });
  }

  void follow();
  return () => stop?.();
}
