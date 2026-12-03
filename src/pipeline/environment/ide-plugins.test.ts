import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { userPluginsFolder } from "./ide-plugins.ts";

const folder = mkdtempSync(path.join(tmpdir(), "ide-plugins-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);
const ideHome = path.join(folder, "ide");
mkdirSync(ideHome);
writeFileSync(
  path.join(ideHome, "product-info.json"),
  JSON.stringify({
    name: "WebStorm",
    buildNumber: "262.1",
    dataDirectoryName: "WebStorm2026.2"
  })
);

function find() {
  return userPluginsFolder({
    ideHome,
    platform: "win32",
    home: folder,
    env: {
      APPDATA: folder
    }
  });
}

test("is the plugins folder of that IDE's own settings, and an error before there are any", () => {
  assert.throws(find, /--sandbox/u);
  const settings = path.join(folder, "JetBrains", "WebStorm2026.2");
  mkdirSync(settings, { recursive: true });
  assert.equal(find(), path.join(settings, "plugins"));
});
