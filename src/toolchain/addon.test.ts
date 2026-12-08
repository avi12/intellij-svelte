import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, mkdtempSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import { Addon, cargoArtifactName } from "#src/native-addon/platform.js";

import { toolchain } from "./addon.ts";
import { buildThemes } from "./themes.ts";

const { variable } = Addon.TOOLCHAIN;
// macOS refuses a library whose bytes no longer match its signature, which this test stands a rebuild in with
const IS_SIGNED = process.platform === "darwin";

test("a rebuilt toolchain addon is what the next step runs, in the same Node process", { skip: IS_SIGNED }, () => {
  // Left behind in the temporary folder: Windows locks a loaded library until the process ends
  const folder = mkdtempSync(path.join(tmpdir(), "toolchain-swap-"));
  const library = path.join(folder, cargoArtifactName({ addon: Addon.TOOLCHAIN }));
  copyFileSync(ensureAddonBuild({ addon: Addon.TOOLCHAIN }), library);
  const named = process.env[variable];
  process.env[variable] = library;
  try {
    const first = toolchain();
    assert.equal(toolchain(), first, "an unchanged build stays loaded");

    utimesSync(library, new Date(), new Date(Date.now() + 1000));
    assert.equal(toolchain(), first, "a library that was only touched stays loaded");

    appendFileSync(library, "another build");
    assert.notEqual(toolchain(), first);
    const [theme] = buildThemes({
      theme: {
        name: "Dusk",
        isDark: true
      },
      entrypointName: "dusk",
      pluginId: "com.example",
      vendor: "Example",
      file: "dusk.theme.ts"
    });
    assert.equal(theme?.themePath, "/themes/dusk.theme.json");
  } finally {
    if (named === undefined) {
      delete process.env[variable];
    } else {
      process.env[variable] = named;
    }
  }
});
