import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { FileSystemChangeType, FileSystemHandleKind } from "./enums.ts";
import { FileSystemDirectoryHandle, findFileByPath } from "./handles.ts";
import { FileSystemObserver } from "./observer.ts";
import type { FileSystemChangeRecord } from "./observer.ts";
import { showOpenFilePicker, showSaveFilePicker } from "./pickers.ts";

async function temporaryFolder() {
  const path = await mkdtemp(join(tmpdir(), "files-"));
  return {
    path,
    folder: new FileSystemDirectoryHandle(path),
    remove: () =>
      rm(path, {
        recursive: true,
        force: true
      })
  };
}

test("a directory handle makes, lists, resolves and removes entries", async () => {
  const { folder, remove } = await temporaryFolder();
  await assert.rejects(folder.getFileHandle("a.txt"), { name: "NotFoundError" });
  const file = await folder.getFileHandle("a.txt", { create: true });
  const sub = await folder.getDirectoryHandle("sub", { create: true });
  await assert.rejects(folder.getFileHandle("sub"), { name: "TypeMismatchError" });
  await assert.rejects(folder.getFileHandle("../a.txt"), TypeError);
  await sub.getFileHandle("b.txt", { create: true });
  assert.deepEqual((await Array.fromAsync(folder.keys())).toSorted(), ["a.txt", "sub"]);
  assert.deepEqual(await folder.resolve(file), ["a.txt"]);
  assert.equal(await sub.resolve(file), null);
  assert.ok(await file.isSameEntry(await folder.getFileHandle("a.txt")));
  await assert.rejects(folder.removeEntry("sub"), { name: "InvalidModificationError" });
  await folder.removeEntry("sub", { recursive: true });
  assert.equal(await findFileByPath(sub.path), null);
  assert.equal((await findFileByPath(file.path))?.kind, FileSystemHandleKind.FILE);
  await remove();
});

test("a writable changes the file only on close, and an abort leaves it", async () => {
  const { path, folder, remove } = await temporaryFolder();
  const handle = await folder.getFileHandle("a.json", { create: true });
  await writeFile(handle.path, "old text");

  const kept = await handle.createWritable({ keepExistingData: true });
  await kept.write("new");
  await kept.seek(4);
  await kept.write(new Blob(["TEXT"]));
  assert.equal(await readFile(handle.path, "utf8"), "old text");
  await kept.close();
  assert.equal(await readFile(handle.path, "utf8"), "new TEXT");

  const dropped = await handle.createWritable();
  await dropped.write("gone");
  await dropped.abort();
  const file = await handle.getFile();
  assert.equal(await file.text(), "new TEXT");
  assert.equal(file.type, "application/json");
  assert.deepEqual(await readdir(path), ["a.json"]);
  await remove();
});

test("pickers ask the IDE for its chooser, and a closed one aborts", async () => {
  const { path, remove } = await temporaryFolder();
  const ide = await createFakeIde();
  await assert.rejects(showOpenFilePicker(), { name: "AbortError" });
  ide.chooseFiles(join(path, "a.ts"), join(path, "b.ts"));
  const handles = await showOpenFilePicker({
    multiple: true,
    types: [
      {
        accept: {
          "text/plain": [".ts", ".d.ts"]
        }
      }
    ]
  });
  assert.deepEqual(
    handles.map(({ name }) => name),
    ["a.ts", "b.ts"]
  );
  assert.deepEqual(ide.choosers.at(-1)?.extensions, ["ts", "d.ts"]);
  assert.equal(ide.choosers.at(-1)?.isMultiple, true);

  ide.chooseFiles(join(path, "new.txt"));
  const saved = await showSaveFilePicker({ suggestedName: "new.txt" });
  assert.equal(await (await saved.getFile()).text(), "");
  await ide.stop();
  await remove();
});

test("an observer hears what appears and disappears, until it disconnects", async () => {
  const { path, folder, remove } = await temporaryFolder();
  const records: FileSystemChangeRecord[] = [];
  const observer = new FileSystemObserver(batch => records.push(...batch));
  await observer.observe(folder);

  async function heard(type: string) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (records.some(record => record.type === type)) {
        return true;
      }

      await delay(20);
    }

    return false;
  }

  await writeFile(join(path, "a.txt"), "a");
  assert.ok(await heard(FileSystemChangeType.APPEARED));
  assert.deepEqual(records[0]?.relativePathComponents, ["a.txt"]);
  await rm(join(path, "a.txt"));
  assert.ok(await heard(FileSystemChangeType.DISAPPEARED));
  observer.disconnect();
  const count = records.length;
  await writeFile(join(path, "b.txt"), "b");
  await delay(250);
  assert.equal(records.length, count);
  await remove();
});
