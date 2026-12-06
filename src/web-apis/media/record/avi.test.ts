import assert from "node:assert/strict";
import { test } from "node:test";

import { buildAvi } from "./avi.ts";

const RIFF_HEADER_BYTES = 8;

test("an AVI of two odd-sized pictures is padded, sized and indexed", async () => {
  const frames = [new Uint8Array([0xff, 0xd8, 1]), new Uint8Array([0xff, 0xd8, 2, 3, 0xff, 0xd9])];
  const file = Buffer.from(
    await new Blob(
      buildAvi({
        frames,
        width: 4,
        height: 2,
        framesPerSecond: 10
      })
    ).arrayBuffer()
  );

  assert.equal(file.toString("ascii", 0, 4), "RIFF");
  assert.equal(file.readUInt32LE(4), file.length - RIFF_HEADER_BYTES);
  assert.equal(file.toString("ascii", 8, 12), "AVI ");

  const avih = file.indexOf("avih");
  assert.equal(file.readUInt32LE(avih + 8), 100_000, "100 ms a picture at 10 pictures a second");
  assert.equal(file.readUInt32LE(avih + 8 + 16), 2, "the total of pictures");
  assert.equal(file.readUInt32LE(avih + 8 + 32), 4);

  const movi = file.indexOf("movi");
  const index = file.indexOf("idx1");
  assert.equal(file.readUInt32LE(index + 4), 32);
  const firstOffset = file.readUInt32LE(index + 8 + 8);
  assert.equal(file.toString("ascii", movi + firstOffset, movi + firstOffset + 4), "00dc");
  const secondOffset = file.readUInt32LE(index + 8 + 16 + 8);
  assert.equal(secondOffset, 4 + 8 + 4, "the first picture takes its 3 bytes and one of padding");
  assert.equal(file.readUInt32LE(index + 8 + 16 + 12), 6);
});
