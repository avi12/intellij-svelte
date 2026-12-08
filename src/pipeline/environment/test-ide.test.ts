import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { testIdeFolder } from "./test-ide.ts";

const PRODUCT = {
  name: "WebStorm",
  buildNumber: "263.1",
  dataDirectoryName: "WebStorm2026.3"
};

test("the test IDE lives in the user's data folder, one per IDE version", () => {
  const ideHome = mkdtempSync(path.join(tmpdir(), "ide-"));
  writeFileSync(path.join(ideHome, "product-info.json"), JSON.stringify(PRODUCT));

  assert.equal(
    testIdeFolder({
      ideHome,
      platform: "win32",
      home: "home",
      env: {
        LOCALAPPDATA: "local"
      }
    }),
    path.join("local", "intellij-svelte", "test-ide", "WebStorm2026.3")
  );
});
