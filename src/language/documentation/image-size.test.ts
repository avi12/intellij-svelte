import assert from "node:assert/strict";
import { describe, it } from "node:test";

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
