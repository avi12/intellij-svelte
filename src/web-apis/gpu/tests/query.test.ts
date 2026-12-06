import assert from "node:assert/strict";
import { test } from "node:test";

import { gpu } from "#src/web-apis/gpu/adapter.js";
import { GPUBufferUsage, GPUTextureUsage } from "#src/web-apis/gpu/enums.js";

import { openChecked, readBuffer, RED_TRIANGLE } from "./setup.ts";

function resolveTarget(device: GPUDevice) {
  return device.createBuffer({
    size: 2 * BigUint64Array.BYTES_PER_ELEMENT,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
  });
}

test("an occlusion query counts the samples a draw passed", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  const module = device.createShaderModule({ code: RED_TRIANGLE });
  const format = "rgba8unorm";
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module
    },
    fragment: {
      module,
      targets: [
        {
          format
        }
      ]
    }
  });
  const querySet = device.createQuerySet({
    type: "occlusion",
    count: 2
  });
  assert.deepEqual([querySet.type, querySet.count], ["occlusion", 2]);
  const target = device.createTexture({
    size: [4, 4],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT
  });
  const resolved = resolveTarget(device);
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: target.createView(),
        loadOp: "clear",
        storeOp: "store"
      }
    ],
    occlusionQuerySet: querySet
  });
  pass.setPipeline(pipeline);
  pass.beginOcclusionQuery(0);
  pass.draw(3);
  pass.endOcclusionQuery();
  // Nothing drawn
  pass.beginOcclusionQuery(1);
  pass.endOcclusionQuery();
  pass.end();
  encoder.resolveQuerySet(querySet, 0, 2, resolved, 0);
  device.queue.submit([encoder.finish()]);
  const [drawn = 0n, empty] = new BigUint64Array(
    await readBuffer({
      device,
      source: resolved
    })
  );
  assert.ok(drawn > 0n, "the triangle passed samples");
  assert.equal(empty, 0n);
  assert.deepEqual(errors, []);
});

test("a pass writes timestamps on a device that asked for them", async context => {
  const adapter = await gpu.requestAdapter();
  if (!adapter?.features.has("timestamp-query")) {
    context.skip("no timestamp queries");
    return;
  }

  const plain = await adapter.requestDevice();
  assert.throws(
    () =>
      plain.createQuerySet({
        type: "timestamp",
        count: 2
      }),
    TypeError
  );
  const device = await adapter.requestDevice({ requiredFeatures: ["timestamp-query"] });
  device.pushErrorScope("validation");
  const querySet = device.createQuerySet({
    type: "timestamp",
    count: 2
  });
  const resolved = resolveTarget(device);
  const encoder = device.createCommandEncoder();
  encoder
    .beginComputePass({
      timestampWrites: {
        querySet,
        beginningOfPassWriteIndex: 0,
        endOfPassWriteIndex: 1
      }
    })
    .end();
  encoder.resolveQuerySet(querySet, 0, 2, resolved, 0);
  device.queue.submit([encoder.finish()]);
  const [beginning = 0n, end = 0n] = new BigUint64Array(
    await readBuffer({
      device,
      source: resolved
    })
  );
  assert.ok(beginning > 0n);
  assert.ok(end >= beginning);
  assert.equal(await device.popErrorScope(), null);
});
