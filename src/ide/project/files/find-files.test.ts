import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { FileKind, findProjectFiles } from "#src/ide/project/files/find-files.js";
import { SKIPPED_FOLDERS } from "#src/ide/project/files/skipped-folders.js";
import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";

const root = mkdtempSync(path.join(tmpdir(), "find-files-"));
after(() =>
  rmSync(root, {
    recursive: true,
    force: true
  })
);

const PNG_HEAD = "\u0089PNG";

function write({ relative, text = "" }: { relative: string; text?: string }) {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(text, "latin1"));
  return file;
}

// The fake sniffer says a file is a PNG when it starts like one, and no media otherwise
function installSniffer() {
  installAddon(
    parseAddonExports({
      file: "fake",
      exports: {
        addonVersion: () => "test",
        cssRegistry: () => "",
        declarationProblem: () => null,
        declarationWarning: () => null,
        checkStylesheet: () => null,
        matchMedia: () => null,
        StyleEngine: class {},
        sniffMediaFile: (head: Uint8Array) =>
          Buffer.from(head).toString("latin1").startsWith(PNG_HEAD) ? { mime: "image/png" } : null
      }
    })
  );
}

const app = write({ relative: "src/App.svelte" });
const nested = write({ relative: "src/lib/Button.SVELTE" });
write({ relative: "node_modules/pkg/Dep.svelte" });
write({ relative: "dist/Built.svelte" });
write({ relative: "src/.svelte-kit/Gen.svelte" });
const logo = write({
  relative: "src/logo.png",
  text: `${PNG_HEAD}...`
});
const fake = write({
  relative: "src/fake.png",
  text: "not a picture"
});
const renamed = write({
  relative: "public/photo.webp",
  text: `${PNG_HEAD}...`
});
write({
  relative: "src/notes.txt",
  text: `${PNG_HEAD}...`
});

test("finds by extension, any case, with or without the dot, skipping the table's folders", async () => {
  assert.deepEqual(
    await findProjectFiles({
      roots: root,
      extensions: [".svelte"]
    }),
    [app, nested].toSorted()
  );
  assert.ok(SKIPPED_FOLDERS.has("node_modules") && SKIPPED_FOLDERS.has("target") && SKIPPED_FOLDERS.has(".gradle"));
});

test("a picture is what its content says, not its name", async () => {
  installSniffer();
  assert.deepEqual(
    await findProjectFiles({
      roots: root,
      kind: FileKind.PICTURE
    }),
    [logo, renamed].toSorted()
  );
  assert.deepEqual(
    await findProjectFiles({
      roots: root,
      kind: FileKind.PICTURE,
      extensions: ["png"]
    }),
    [logo]
  );
  assert.ok(
    !(
      await findProjectFiles({
        roots: root,
        kind: FileKind.PICTURE
      })
    ).includes(fake)
  );
});

test("the limit stops the walk and extra folders can be skipped", async () => {
  assert.equal(
    (
      await findProjectFiles({
        roots: root,
        extensions: ["svelte"],
        limit: 1
      })
    ).length,
    1
  );
  assert.deepEqual(
    await findProjectFiles({
      roots: root,
      extensions: ["svelte"],
      skip: ["lib"]
    }),
    [app]
  );
});

test("a root that is a file is tested as it is, and each file is listed once", async () => {
  const found = await findProjectFiles({
    roots: [app, path.join(root, "src"), path.join(root, "missing")],
    extensions: ["svelte"]
  });
  assert.deepEqual(found, [app, nested].toSorted());
});
