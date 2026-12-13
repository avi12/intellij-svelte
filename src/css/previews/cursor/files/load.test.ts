import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { loadCursorFile } from "#src/css/previews/cursor/files/load.js";
import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";

const folder = mkdtempSync(path.join(tmpdir(), "cursor-load-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const SVG_TEXT = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"></svg>';

function addonSaying(mime: string | null) {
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
        sniffMediaFile: () => (mime === null ? null : { mime })
      }
    })
  );
}

test("the content decides: a .png that holds an SVG is read as an SVG", async () => {
  addonSaying("image/svg+xml");
  const file = path.join(folder, "really-svg.png");
  writeFileSync(file, SVG_TEXT);
  const cursor = await loadCursorFile(file);
  assert.deepEqual(cursor?.image, { svg: SVG_TEXT });
  assert.deepEqual(cursor?.size, {
    width: 24,
    height: 24
  });
});

test("a picture that is no cursor format, or no picture at all, is not a cursor", async () => {
  addonSaying("image/jpeg");
  const jpeg = path.join(folder, "photo.png");
  writeFileSync(jpeg, "jpeg bytes");
  assert.equal(await loadCursorFile(jpeg), undefined);
  addonSaying(null);
  const text = path.join(folder, "notes.cur");
  writeFileSync(text, "just text");
  assert.equal(await loadCursorFile(text), undefined);
});
