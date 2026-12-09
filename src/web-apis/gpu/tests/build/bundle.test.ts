import assert from "node:assert/strict";
import { test } from "node:test";

import { GPUTextureUsage } from "#src/web-apis/gpu/enums.js";

import { openChecked, readPixel, RED_TRIANGLE } from "#src/web-apis/gpu/tests/setup.js";

test("a render bundle draws in every pass that executes it", async context => {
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
  const encoderOfBundle = device.createRenderBundleEncoder({ colorFormats: [format] });
  encoderOfBundle.setPipeline(pipeline);
  encoderOfBundle.draw(3);
  const bundle = encoderOfBundle.finish();
  assert.throws(() => encoderOfBundle.draw(3), { name: "InvalidStateError" });

  const target = device.createTexture({
    size: [4, 4],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC
  });
  for (let round = 0; round < 2; round++) {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: target.createView(),
          loadOp: "clear",
          storeOp: "store"
        }
      ]
    });
    pass.executeBundles([bundle]);
    pass.end();
    device.queue.submit([encoder.finish()]);
    assert.deepEqual(
      await readPixel({
        device,
        texture: target
      }),
      [255, 0, 0, 255]
    );
  }

  assert.deepEqual(errors, []);
});
