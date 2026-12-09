import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { assertKnownSubfolder, placeIn } from "./place.ts";

function withTree({ files, run }: { files: string[]; run: (root: string) => void }) {
  const root = mkdtempSync(path.join(tmpdir(), "place-"));
  try {
    for (const file of files) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "");
    }

    run(root);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
}

test("a group that keeps its files in subfolders takes the one named by --group", () => {
  withTree({
    files: ["g/a/one.ts", "g/b/two.ts"],
    run(root) {
      assert.equal(
        placeIn({
          root,
          base: ".",
          group: "g",
          subfolder: "b"
        }),
        "g/b"
      );
    }
  });
});

test("a group with no loose files and no --group is an error naming the subfolders", () => {
  withTree({
    files: ["g/a/one.ts", "g/b/two.ts"],
    run(root) {
      assert.throws(
        () =>
          placeIn({
            root,
            base: ".",
            group: "g"
          }),
        /pass --group <a \| b>/u
      );
      assert.throws(
        () =>
          placeIn({
            root,
            base: ".",
            group: "g",
            subfolder: "c"
          }),
        /"c" is not one of them/u
      );
    }
  });
});

test("a group with loose files stays at its root unless the subfolder is there", () => {
  withTree({
    files: ["g/loose.ts", "g/a/one.ts"],
    run(root) {
      assert.equal(
        placeIn({
          root,
          base: ".",
          group: "g"
        }),
        "g"
      );
      assert.equal(
        placeIn({
          root,
          base: ".",
          group: "g",
          subfolder: "a"
        }),
        "g/a"
      );
      assert.equal(
        placeIn({
          root,
          base: ".",
          group: "g",
          subfolder: "zzz"
        }),
        "g"
      );
    }
  });
});

test("a group folder that does not exist yet is created at its root", () => {
  withTree({
    files: [],
    run(root) {
      assert.equal(
        placeIn({
          root,
          base: ".",
          group: "new"
        }),
        "new"
      );
    }
  });
});

test("a --group that no place has is a typo that names the ones that exist", () => {
  withTree({
    files: ["g/a/one.ts"],
    run(root) {
      const places = [
        {
          base: ".",
          group: "g"
        }
      ];
      assert.doesNotThrow(() =>
        assertKnownSubfolder({
          root,
          places,
          subfolder: "a"
        })
      );
      assert.doesNotThrow(() =>
        assertKnownSubfolder({
          root,
          places
        })
      );
      assert.throws(
        () =>
          assertKnownSubfolder({
            root,
            places,
            subfolder: "b"
          }),
        /no subfolder of \.\/g: a/u
      );
    }
  });
});
