import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";

import { imageSizeAttributes } from "./image-size.ts";

function pngHeader({ width, height }: { width: number; height: number }) {
  const bytes = Buffer.alloc(24);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

describe("imageSizeAttributes", () => {
  it("reads a PNG size from its header", () => {
    assert.equal(
      imageSizeAttributes(
        pngHeader({
          width: 64,
          height: 32
        })
      ),
      ' width="64" height="32"'
    );
  });

  it("narrows a wide PNG, keeping its shape", () => {
    assert.equal(
      imageSizeAttributes(
        pngHeader({
          width: 640,
          height: 320
        })
      ),
      ' width="320" height="160"'
    );
  });

  it("reads an SVG size", () => {
    assert.equal(
      imageSizeAttributes(`data:image/svg+xml;base64,${btoa('<svg width="10" height="20"/>')}`),
      ' width="10" height="20"'
    );
  });

  it("leaves a truncated or unknown image alone", () => {
    assert.equal(imageSizeAttributes("data:image/png;base64,AAAA"), "");
    assert.equal(imageSizeAttributes("data:image/webp;base64,AAAA"), "");
  });
});

describe("imageSizeAttributes with the sniffer", () => {
  it("reads the picture as what its bytes are, not what the data URI claims", () => {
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
          sniffMediaFile: () => ({ mime: "image/svg+xml" })
        }
      })
    );
    const svg = '<svg width="64" height="32"></svg>';
    assert.equal(
      imageSizeAttributes(`data:image/png;base64,${Buffer.from(svg).toString("base64")}`),
      ' width="64" height="32"'
    );
  });
});
