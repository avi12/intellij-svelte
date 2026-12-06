// The web's GPURenderBundleEncoder and GPURenderBundle: draws recorded once and replayed by any number of passes.

import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { GpuObject } from "#src/web-apis/gpu/core/object.js";
import { CommandStream } from "#src/web-apis/gpu/core/stream.js";

import { RenderCommands } from "./render-commands.ts";

/** The web's `GPURenderBundle`. */
export class GpuRenderBundle extends GpuObject implements GPURenderBundle {
  declare readonly __brand: "GPURenderBundle";
}

/** The web's `GPURenderBundleEncoder`. */
export class GpuRenderBundleEncoder extends RenderCommands implements GPURenderBundleEncoder {
  declare readonly __brand: "GPURenderBundleEncoder";
  private readonly core: DeviceCore;
  private readonly descriptor: string;

  constructor(core: DeviceCore, descriptor: GPURenderBundleEncoderDescriptor) {
    super({
      stream: new CommandStream(),
      held: []
    });
    this.core = core;
    this.label = descriptor.label ?? "";
    this.descriptor = JSON.stringify({
      ...descriptor,
      colorFormats: Array.from(descriptor.colorFormats, format => format ?? null)
    });
  }

  finish({ label }: GPURenderBundleDescriptor = {}) {
    // Throws on a second finish, and every later command throws too
    this.record();
    this.isEnded = true;
    const bundle = new GpuRenderBundle(this.core, label);
    const stream = this.recording.stream.take();
    this.core.run(native => native.createBundle(bundle.id, this.descriptor, stream));
    return bundle;
  }
}
