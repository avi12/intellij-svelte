import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createCanvasContexts } from "#src/canvas/link/canvas-link.js";
import { installWebGpuGlobals } from "#src/web-apis/gpu/globals.js";
import { openGpu } from "#src/web-apis/gpu/tests/setup.js";

test("three.js's WebGPURenderer draws a lit mesh and the pixels read back", async context => {
  const probe = await openGpu();
  if (!probe) {
    context.skip("no GPU");
    return;
  }

  probe.destroy();
  installWebGpuGlobals();
  const three = await import("three/webgpu");
  const gpuContext = createCanvasContexts(() => null).getContext("webgpu");
  assert.ok(gpuContext);
  const renderer = new three.WebGPURenderer({
    canvas: gpuContext.canvas,
    antialias: true
  });
  await renderer.init();
  // Its animation loop would keep the process alive after a failure
  context.after(() => renderer.dispose());
  renderer.setSize(64, 64, false);

  const errors: unknown[] = [];
  const warn = context.mock.method(console, "error", (...parts: unknown[]) => errors.push(parts.join(" ")));
  const scene = new three.Scene();
  scene.background = new three.Color(0, 0, 1);
  const camera = new three.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 3;
  const light = new three.DirectionalLight(0xffffff, 3);
  light.position.set(0, 0, 1);
  scene.add(light, new three.Mesh(new three.BoxGeometry(1, 1, 1), new three.MeshStandardMaterial({ color: 0xff0000 })));

  const target = new three.RenderTarget(64, 64);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 64, 64);
  const center = (32 * 64 + 32) * 4;
  assert.ok(Number(pixels[center]) > 60, "the box is red");
  assert.ok(Number(pixels[center + 2]) < 60);
  assert.ok(Number(pixels[2]) > 200, "the corner is the blue background");

  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  await delay(0);
  assert.deepEqual(errors, []);
  warn.mock.restore();
});
