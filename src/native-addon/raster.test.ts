import assert from "node:assert/strict";
import { test } from "node:test";

import { installAddon } from "./current.ts";
import { parseAddonExports } from "./exports.ts";
import { decodableRaster } from "./raster.ts";

const WEBP = Buffer.from("RIFF....WEBPVP8L").toString("base64");
const JPEG = Buffer.from([0xff, 0xd8, 0xff]).toString("base64");
const PNG = Buffer.from("png bytes");

function installFakeAddon() {
  const redrawn: string[] = [];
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
        sniffMedia: (head: Uint8Array) => (Buffer.from(head).includes("WEBP") ? "image/webp" : "image/jpeg"),
        rasterToPng(bytes: Uint8Array) {
          redrawn.push(Buffer.from(bytes).toString("base64"));
          return PNG;
        }
      }
    })
  );
  return redrawn;
}

test("a WebP is redrawn as PNG by the addon, and a format the host decodes is sent as it came", () => {
  const redrawn = installFakeAddon();
  assert.equal(decodableRaster(WEBP), PNG.toString("base64"));
  assert.equal(decodableRaster(JPEG), JPEG);
  assert.deepEqual(redrawn, [WEBP]);
});
