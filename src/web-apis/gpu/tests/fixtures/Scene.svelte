<script lang="ts">
  import { requestAnimationFrame } from "#src/canvas/link/animation-frame.js";
  import { Canvas } from "#src/components/index.js";
  import { gpu } from "#src/web-apis/gpu/index.js";

  import { made, scene } from "./scene.svelte.ts";

  let canvas: Canvas | undefined = $state.raw();

  async function start(target: Canvas) {
    const device = await (await gpu.requestAdapter())?.requestDevice();
    const context = target.getContext("webgpu");
    if (!device || !context) {
      return;
    }

    made.push(device);
    context.configure({
      device,
      format: gpu.getPreferredCanvasFormat()
    });
    function frame() {
      if (!device || !context) {
        return;
      }

      const encoder = device.createCommandEncoder();
      encoder
        .beginRenderPass({
          colorAttachments: [
            {
              view: context.getCurrentTexture().createView(),
              loadOp: "clear",
              storeOp: "store",
              clearValue: [scene.red, 0, 0, 1]
            }
          ]
        })
        .end();
      device.queue.submit([encoder.finish()]);

      if (scene.isAnimating) {
        requestAnimationFrame(frame);
      }
    }

    frame();
  }

  $effect(() => {
    if (canvas) {
      void start(canvas);
    }
  });
</script>

{#if scene.isShown}
  <Canvas bind:this={canvas} height={4} label="Scene" width={8} />
{/if}
