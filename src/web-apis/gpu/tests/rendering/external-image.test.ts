import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateSync } from "node:zlib";

import { createImageBitmap, ImageData } from "#src/canvas/index.js";
import { GPUTextureUsage } from "#src/web-apis/gpu/enums.js";
import { openChecked, readPixel } from "#src/web-apis/gpu/tests/setup.js";

const USAGE = GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
const RED_GREEN = [255, 0, 0, 255, 0, 255, 0, 128];

function target({ device, format }: { device: GPUDevice; format: GPUTextureFormat }) {
  return device.createTexture({
    size: [2, 1],
    format,
    usage: USAGE
  });
}

// A 2 by 1 PNG of the pixels above, written by hand so no encoder is needed
function png() {
  const crcTable = Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xed_b8_83_20 ^ (value >>> 1) : value >>> 1;
    }

    return value >>> 0;
  });
  function chunk(kind: string, data: Buffer) {
    const body = Buffer.concat([Buffer.from(kind), data]);
    let crc = 0xff_ff_ff_ff;
    for (const byte of body) {
      crc = (crcTable[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    }

    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    const check = Buffer.alloc(4);
    check.writeUInt32BE((crc ^ 0xff_ff_ff_ff) >>> 0);
    return Buffer.concat([size, body, check]);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(2, 0);
  header.writeUInt32BE(1, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, ...RED_GREEN]))),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

/** Copies a whole picture into a texture the way a plugin would, with the options of `destination`. */
function copyInto({
  device,
  source,
  destination,
  size = [2, 1],
  sourceOptions = {}
}: {
  device: GPUDevice;
  source: GPUCopyExternalImageSourceInfo["source"];
  destination: GPUCopyExternalImageDestInfo;
  size?: GPUExtent3DStrict;
  sourceOptions?: Partial<GPUCopyExternalImageSourceInfo>;
}) {
  device.queue.copyExternalImageToTexture(
    {
      source,
      ...sourceOptions
    },
    destination,
    size
  );
}

test("an ImageData is copied into the texture's format, flipped and premultiplied as asked", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  const source = new ImageData(2, 1, new Uint8ClampedArray(RED_GREEN));
  const rgba = target({
    device,
    format: "rgba8unorm"
  });
  copyInto({
    device,
    source,
    destination: {
      texture: rgba
    }
  });
  const second = await readPixel({
    device,
    texture: rgba,
    origin: [1, 0]
  });
  assert.deepEqual(second, [0, 255, 0, 128]);

  const bgra = target({
    device,
    format: "bgra8unorm"
  });
  copyInto({
    device,
    source,
    destination: {
      texture: bgra,
      premultipliedAlpha: true
    }
  });
  const premultiplied = await readPixel({
    device,
    texture: bgra,
    origin: [1, 0]
  });
  assert.deepEqual(premultiplied, [0, 128, 0, 128]);

  const half = target({
    device,
    format: "rgba16float"
  });
  copyInto({
    device,
    source,
    destination: {
      texture: half
    },
    size: [1, 1]
  });
  const floats = await readPixel({
    device,
    texture: half,
    bytes: 8
  });
  assert.deepEqual(floats, [0, 60, 0, 0, 0, 0, 0, 60]);
  assert.deepEqual(errors, []);
});

test("an ImageBitmap is decoded once and a bad request is the web's error", async context => {
  const { device } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  const source = await createImageBitmap(new Blob([png()]));
  const texture = target({
    device,
    format: "rgba8unorm"
  });
  const destination = {
    texture
  };
  copyInto({
    device,
    source,
    destination
  });
  const { pixels } = source;
  assert.ok(pixels);
  copyInto({
    device,
    source,
    destination
  });
  assert.equal(source.pixels, pixels);
  const first = await readPixel({
    device,
    texture
  });
  assert.deepEqual(first, [255, 0, 0, 255]);

  assert.throws(
    () =>
      copyInto({
        device,
        source,
        destination,
        size: [3, 1]
      }),
    { name: "OperationError" }
  );
  assert.throws(
    () =>
      copyInto({
        device,
        source,
        destination: {
          texture,
          colorSpace: "display-p3"
        }
      }),
    { name: "NotSupportedError" }
  );
  source.close();
  assert.throws(
    () =>
      copyInto({
        device,
        source,
        destination
      }),
    { name: "InvalidStateError" }
  );
});
