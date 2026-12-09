import assert from "node:assert/strict";
import { test } from "node:test";

import { ImageData } from "#src/canvas/index.js";
import { createReleaseScope } from "#src/ide/session.js";
import { GPUTextureUsage } from "#src/web-apis/gpu/enums.js";

import { openGpu, RED_TRIANGLE } from "#src/web-apis/gpu/tests/setup.js";

// What a plugin's part holds when `dev` replaces it: a device with bundles, query sets and copied pictures
async function useEverything(device: GPUDevice) {
  const format = "rgba8unorm";
  const module = device.createShaderModule({ code: RED_TRIANGLE });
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
  const encoder = device.createRenderBundleEncoder({ colorFormats: [format] });
  encoder.setPipeline(pipeline);
  encoder.draw(3);
  const bundle = encoder.finish();
  const querySet = device.createQuerySet({
    type: "occlusion",
    count: 1
  });
  const texture = device.createTexture({
    size: [1, 1],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST
  });
  const commands = device.createCommandEncoder();
  const pass = commands.beginRenderPass({
    colorAttachments: [
      {
        view: texture.createView(),
        loadOp: "clear",
        storeOp: "store"
      }
    ],
    occlusionQuerySet: querySet
  });
  pass.executeBundles([bundle]);
  pass.end();
  device.queue.submit([commands.finish()]);
  device.queue.copyExternalImageToTexture(
    {
      source: new ImageData(1, 1)
    },
    {
      texture
    },
    [1, 1]
  );
  await device.queue.onSubmittedWorkDone();
}

test("a replaced part of the plugin lets go of its bundles and query sets, and the next one starts afresh", async context => {
  const probe = await openGpu();
  if (!probe) {
    context.skip("no GPU");
    return;
  }

  probe.destroy();
  for (const round of [1, 2]) {
    const scope = createReleaseScope();
    const device = await scope.run(openGpu);
    assert.ok(device, `round ${round}`);
    await scope.run(() => useEverything(device));
    scope.release();
    assert.equal((await device.lost).reason, "destroyed");
    // What the old code still holds is inert, as after the web's own destroy
    assert.doesNotThrow(() =>
      device.createQuerySet({
        type: "occlusion",
        count: 1
      })
    );
  }
});
