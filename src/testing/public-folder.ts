import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";

const EDIT_SETTLES_MS = 500;

/**
 * A temporary `public/` folder holding `page.html`, as a `dev` run points the app at one.
 *
 * @returns `edit`, which rewrites the page and waits for the watcher, and `remove`.
 * @example
 *   const folder = await publicFolder();
 *   await folder.edit();
 *   await folder.remove();
 */
export async function publicFolder() {
  const folder = await mkdtemp(path.join(tmpdir(), "public-"));
  await writeFile(path.join(folder, "page.html"), "<p>1</p>");
  process.env[PUBLIC_ENV] = folder;
  return {
    async edit() {
      await writeFile(path.join(folder, "page.html"), "<p>2</p>");
      await delay(EDIT_SETTLES_MS);
    },
    async remove() {
      delete process.env[PUBLIC_ENV];
      await rm(folder, {
        recursive: true,
        force: true
      });
    }
  };
}
