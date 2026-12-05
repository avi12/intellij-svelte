import assert from "node:assert/strict";
import { test } from "node:test";

import { gpu } from "#src/web-apis/gpu/adapter.js";
import { gpuAddon, installGpuAddon } from "#src/web-apis/gpu/addon/load.js";
import { GPUBufferUsage, GPUMapMode } from "#src/web-apis/gpu/enums.js";

import { openChecked, openGpu } from "./setup.ts";

const SHADER = `
@group(0) @binding(0) var<storage, read_write> values: array<u32>;
@compute @workgroup_size(4)
fn main(@builtin(global_invocation_id) at: vec3u) { values[at.x] = values[at.x] * 2u; }
`;

test("a compute pass doubles numbers, read back with mapAsync", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  const input = new Uint32Array([1, 2, 3, 4]);
  const storage = device.createBuffer({
    size: input.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    mappedAtCreation: true
  });
  new Uint32Array(storage.getMappedRange()).set(input);
  storage.unmap();
  const readback = device.createBuffer({
    size: input.byteLength,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
  });
  const pipeline = await device.createComputePipelineAsync({
    layout: "auto",
    compute: {
      module: device.createShaderModule({ code: SHADER })
    }
  });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: {
            buffer: storage
          }
        }
      ]
    })
  );
  pass.dispatchWorkgroups(1);
  pass.end();
  encoder.copyBufferToBuffer(storage, readback);
  device.queue.submit([encoder.finish()]);
  await device.queue.onSubmittedWorkDone();

  await readback.mapAsync(GPUMapMode.READ);
  assert.deepEqual([...new Uint32Array(readback.getMappedRange())], [2, 4, 6, 8]);
  readback.unmap();
  assert.deepEqual(errors, []);
  device.destroy();
});

test("what is not valid is an error of the device, never the end of the process", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  device.pushErrorScope("validation");
  device.createShaderModule({ code: "not wgsl" });
  assert.match((await device.popErrorScope())?.message ?? "", /./u);

  const buffer = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.COPY_DST
  });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({ colorAttachments: [] });
  pass.setVertexBuffer(0, buffer, 64);
  pass.end();
  device.queue.submit([encoder.finish()]);
  await assert.rejects(buffer.mapAsync(GPUMapMode.READ, 0, 64), { name: "OperationError" });
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(errors.length > 0);
  device.destroy();
});

test("a swap of the addon destroys every device, and a destroyed one does nothing", async context => {
  const device = await openGpu();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  installGpuAddon(gpuAddon());
  assert.equal((await device.lost).reason, "destroyed");
  device.createBuffer({
    size: 4,
    usage: GPUBufferUsage.COPY_DST
  });
  device.queue.submit([device.createCommandEncoder().finish()]);
  assert.ok(await gpu.requestAdapter());
});
