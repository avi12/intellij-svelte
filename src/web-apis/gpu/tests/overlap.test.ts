import assert from "node:assert/strict";
import { test } from "node:test";

import { GPUBufferUsage, GPUMapMode } from "#src/web-apis/gpu/enums.js";

import { openChecked } from "./setup.ts";

test("a device takes other calls, and its end, while a map is pending", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  const descriptor = {
    size: 4,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
  };
  const buffer = device.createBuffer(descriptor);
  const mapping = buffer.mapAsync(GPUMapMode.READ);
  device.createBuffer(descriptor).destroy();
  device.queue.submit([device.createCommandEncoder().finish()]);
  device.pushErrorScope("validation");
  assert.equal(await device.popErrorScope(), null);
  await mapping;
  assert.deepEqual(errors, []);

  buffer.unmap();
  const second = buffer.mapAsync(GPUMapMode.READ);
  device.destroy();
  await second.catch(() => "aborted");
});
