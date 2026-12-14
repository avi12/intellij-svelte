import assert from "node:assert/strict";
import { test } from "node:test";

import { GPUBufferUsage, GPUMapMode, GPUShaderStage, GPUTextureUsage } from "#src/web-apis/gpu/enums.js";
import { openChecked } from "#src/web-apis/gpu/tests/setup.js";

// A full-screen triangle whose colour is a texture's, tinted by a uniform
const SHADER = `
@group(0) @binding(0) var<uniform> tint: vec4f;
@group(0) @binding(1) var image: texture_2d<f32>;
@group(0) @binding(2) var nearest: sampler;
struct Out { @builtin(position) position: vec4f, @location(0) uv: vec2f }
@vertex fn vertex(@location(0) at: vec2f) -> Out {
  return Out(vec4f(at, 0.5, 1.0), at);
}
@fragment fn fragment(input: Out) -> @location(0) vec4f {
  return textureSample(image, nearest, vec2f(0.5)) * tint;
}
`;
const SIZE = 64;
const BYTES_PER_ROW = 256;

test("an indexed draw with a uniform, a texture and a depth test is read back pixel by pixel", async context => {
  const { device, errors } = await openChecked();
  if (!device) {
    context.skip("no GPU");
    return;
  }

  function filled({ data, usage }: { data: Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>; usage: number }) {
    const buffer = device?.createBuffer({
      size: data.byteLength,
      usage: usage | GPUBufferUsage.COPY_DST
    });
    assert.ok(buffer);
    device?.queue.writeBuffer(buffer, 0, data);
    return buffer;
  }

  // The left half of the target
  const vertices = filled({
    data: new Float32Array([-1, -1, 0, -1, 0, 1, -1, 1]),
    usage: GPUBufferUsage.VERTEX
  });
  const indices = filled({
    data: new Uint16Array([0, 1, 2, 0, 2, 3]),
    usage: GPUBufferUsage.INDEX
  });
  const tint = filled({
    data: new Float32Array([1, 0.5, 1, 1]),
    usage: GPUBufferUsage.UNIFORM
  });
  const image = device.createTexture({
    size: [1, 1],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
  });
  device.queue.writeTexture(
    {
      texture: image
    },
    new Uint8Array([255, 255, 0, 255]),
    {
      bytesPerRow: 4
    },
    [1, 1]
  );

  const layout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: {}
      },
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        texture: {}
      },
      {
        binding: 2,
        visibility: GPUShaderStage.FRAGMENT,
        sampler: {}
      }
    ]
  });
  const module = device.createShaderModule({ code: SHADER });
  assert.deepEqual((await module.getCompilationInfo()).messages, []);
  const pipeline = device.createRenderPipeline({
    layout: device.createPipelineLayout({
      bindGroupLayouts: [layout]
    }),
    vertex: {
      module,
      buffers: [
        {
          arrayStride: 8,
          attributes: [
            {
              shaderLocation: 0,
              offset: 0,
              format: "float32x2"
            }
          ]
        }
      ]
    },
    fragment: {
      module,
      targets: [
        {
          format: "rgba8unorm",
          blend: {
            color: {},
            alpha: {}
          }
        }
      ]
    },
    primitive: {
      cullMode: "none"
    },
    depthStencil: {
      format: "depth24plus",
      depthWriteEnabled: true,
      depthCompare: "less"
    }
  });
  const target = device.createTexture({
    size: {
      width: SIZE,
      height: SIZE
    },
    format: "rgba8unorm",
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC
  });
  const depth = device.createTexture({
    size: [SIZE, SIZE],
    format: "depth24plus",
    usage: GPUTextureUsage.RENDER_ATTACHMENT
  });
  const readback = device.createBuffer({
    size: BYTES_PER_ROW * SIZE,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });

  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: target.createView(),
        loadOp: "clear",
        storeOp: "store",
        clearValue: [0, 0, 1, 1]
      }
    ],
    depthStencilAttachment: {
      view: depth.createView(),
      depthLoadOp: "clear",
      depthStoreOp: "store",
      depthClearValue: 1
    }
  });
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout,
      entries: [
        {
          binding: 0,
          resource: {
            buffer: tint
          }
        },
        {
          binding: 1,
          resource: image.createView()
        },
        {
          binding: 2,
          resource: device.createSampler()
        }
      ]
    })
  );
  pass.setVertexBuffer(0, vertices);
  pass.setIndexBuffer(indices, "uint16");
  pass.setViewport(0, 0, SIZE, SIZE, 0, 1);
  pass.setScissorRect(0, 0, SIZE, SIZE / 2);
  pass.drawIndexed(6);
  pass.end();
  encoder.copyTextureToBuffer(
    {
      texture: target
    },
    {
      buffer: readback,
      bytesPerRow: BYTES_PER_ROW
    },
    [SIZE, SIZE]
  );
  device.queue.submit([encoder.finish()]);
  await readback.mapAsync(GPUMapMode.READ);
  const pixels = new Uint8Array(readback.getMappedRange());
  function pixel(x: number, y: number) {
    const start = y * BYTES_PER_ROW + x * 4;
    return [...pixels.subarray(start, start + 4)];
  }

  assert.deepEqual(errors, []);
  const [red, green, blue, alpha] = pixel(8, 8);
  // Half of 255 rounds to 127 or 128, whichever the adapter's rasterizer picks: the spec allows both.
  assert.deepEqual([red, blue, alpha], [255, 0, 255], "drawn: yellow tinted");
  assert.ok(green === 127 || green === 128, `drawn: green is ${green}`);
  assert.deepEqual(pixel(56, 8), [0, 0, 255, 255], "right of the quad: cleared");
  assert.deepEqual(pixel(8, 56), [0, 0, 255, 255], "below the scissor: cleared");
  readback.unmap();
  device.destroy();
});
