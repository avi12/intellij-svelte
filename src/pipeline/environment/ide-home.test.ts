import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { findIdes, pickIde, resolveIdeHome } from "./ide-home.ts";

function installIde({
  root,
  folder,
  name,
  buildNumber
}: {
  root: string;
  folder: string;
  name: string;
  buildNumber: string;
}) {
  const home = path.join(root, folder);
  mkdirSync(home, { recursive: true });
  writeFileSync(
    path.join(home, "product-info.json"),
    JSON.stringify({
      name,
      buildNumber
    })
  );
  return home;
}

function withRoot(run: (root: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), "ides-"));
  try {
    run(root);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
}

test("the best IDE is a preferred product, then the newest build", () => {
  const picked = pickIde([
    {
      home: "a",
      name: "PyCharm",
      buildNumber: "263.9"
    },
    {
      home: "b",
      name: "WebStorm",
      buildNumber: "262.100"
    },
    {
      home: "c",
      name: "WebStorm",
      buildNumber: "263.7307.202"
    }
  ]);
  assert.equal(picked?.home, "c");
});

test("IDEs are found flat and under the Toolbox layout", () => {
  withRoot(root => {
    installIde({
      root: path.join(root, "flat"),
      folder: "WebStorm",
      name: "WebStorm",
      buildNumber: "263.1"
    });
    installIde({
      root: path.join(root, "toolbox", "WebStorm", "ch-0"),
      folder: "263.2",
      name: "WebStorm",
      buildNumber: "263.2"
    });
    const ides = findIdes({
      flat: [path.join(root, "flat")],
      toolbox: [path.join(root, "toolbox")]
    });
    assert.deepEqual(ides.map(ide => ide.buildNumber).toSorted(), ["263.1", "263.2"]);
  });
});

test("an IDE that is given wins over the ones found, and a wrong folder names the fix", () => {
  withRoot(root => {
    const given = installIde({
      root,
      folder: "mine",
      name: "PhpStorm",
      buildNumber: "263.5"
    });
    assert.equal(
      resolveIdeHome({
        flag: given,
        env: {}
      }).name,
      "PhpStorm"
    );
    assert.throws(
      () =>
        resolveIdeHome({
          flag: path.join(root, "nope"),
          env: {}
        }),
      /--ide/
    );
  });
});

test("nothing installed fails naming the flag and the variable", () => {
  assert.throws(
    () =>
      resolveIdeHome({
        env: {},
        roots: {
          flat: [],
          toolbox: []
        }
      }),
    /--ide <folder> or set INTELLIJ_SVELTE_IDE_HOME/
  );
});
