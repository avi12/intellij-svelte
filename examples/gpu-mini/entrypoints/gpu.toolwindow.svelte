<script lang="ts" module>
  import { defineToolWindow } from "intellij-svelte/entrypoints";
  import { ToolWindowAnchor } from "intellij-svelte/enums";

  export const toolWindow = defineToolWindow({
    title: "WebGPU",
    anchor: ToolWindowAnchor.RIGHT
  });
</script>

<script lang="ts">
  import { Canvas, CheckBox, Label, Panel, requestAnimationFrame } from "intellij-svelte/components";
  import { gpu, GPUBufferUsage } from "intellij-svelte/web-apis/gpu";

  const SIZE = 480;
  const PERIOD_MS = 1000;
  const CORNERS = 3;
  const SHADER = `
    @group(0) @binding(0) var<uniform> angle: f32;
    struct Corner { @builtin(position) position: vec4f, @location(0) color: vec3f }

    @vertex fn vertex(@builtin(vertex_index) index: u32) -> Corner {
      let turn = angle + f32(index) * 2.0943951;
      var colors = array(vec3f(0.0, 0.9, 1.0), vec3f(1.0, 0.2, 0.6), vec3f(1.0, 0.85, 0.2));
      return Corner(vec4f(cos(turn) * 0.8, sin(turn) * 0.8, 0.0, 1.0), colors[index]);
    }

    @fragment fn fragment(corner: Corner) -> @location(0) vec4f {
      return vec4f(corner.color, 1.0);
    }
  `;

  let canvas: Canvas | undefined = $state.raw();
  let isTurning = $state(true);
  let status = $state("Looking for a GPU");

  async function start(target: Canvas) {
    const adapter = await gpu.requestAdapter();
    const context = target.getContext("webgpu");
    if (!adapter || !context) {
      status = "This machine has no GPU to draw with";
      return;
    }

    const device = await adapter.requestDevice();
    const format = gpu.getPreferredCanvasFormat();
    context.configure({
      device,
      format
    });
    const module = device.createShaderModule({
      code: SHADER
    });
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
    const angle = device.createBuffer({
      size: Float32Array.BYTES_PER_ELEMENT,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });
    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: {
            buffer: angle
          }
        }
      ]
    });
    // Recorded once: every frame replays the same draw
    const recorder = device.createRenderBundleEncoder({
      colorFormats: [format]
    });
    recorder.setPipeline(pipeline);
    recorder.setBindGroup(0, bindGroup);
    recorder.draw(CORNERS);
    const bundle = recorder.finish();
    status = adapter.info.device;

    // The device, and with it this loop's drawing, ends with the plugin and with an edit of this code under `dev`
    function frame(time: number) {
      if (!context) {
        return;
      }

      const turn = isTurning ? time / PERIOD_MS : 0;
      device.queue.writeBuffer(angle, 0, new Float32Array([turn]));
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: context.getCurrentTexture().createView(),
            loadOp: "clear",
            storeOp: "store",
            clearValue: [0.02, 0.09, 0.17, 1]
          }
        ]
      });
      pass.executeBundles([bundle]);
      pass.end();
      device.queue.submit([encoder.finish()]);
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  $effect(() => {
    if (canvas) {
      void start(canvas);
    }
  });
</script>

<Panel class="gpu">
  <Canvas bind:this={canvas} height={SIZE} label="A turning triangle" width={SIZE} />
  <CheckBox isSelected={isTurning} onchange={({ isSelected }) => (isTurning = isSelected)}>Turn</CheckBox>
  <Label>{status}</Label>
</Panel>

<style>
  .gpu {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }
</style>
