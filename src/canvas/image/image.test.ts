import assert from "node:assert/strict";
import { test } from "node:test";

import { createImageBitmap } from "#src/canvas/image/image.js";
import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";

function addonSizing(
  size: {
    width: number;
    height: number;
  } | null
) {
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
        imageSize: () => size
      }
    })
  );
}

test("createImageBitmap takes the size the addon reads from the header", async () => {
  addonSizing({
    width: 24,
    height: 12
  });
  const bitmap = await createImageBitmap(new Blob(["<svg/>"]));
  assert.deepEqual([bitmap.width, bitmap.height, bitmap.base64], [24, 12, Buffer.from("<svg/>").toString("base64")]);
});

test("createImageBitmap refuses a file with no size in its header, naming the kinds it reads", async () => {
  addonSizing(null);
  await assert.rejects(createImageBitmap(new Blob(["text"])), /PNG, JPEG, GIF, BMP, WebP, ICO and sized SVG/u);
});
