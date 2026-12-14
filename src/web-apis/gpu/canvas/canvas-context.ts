// The web's GPUCanvasContext. The picture is one texture; at the end of a turn that took it, the addon writes it into a
// file and the host is told where. While the host reads, only the newest picture waits.

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { CanvasTarget } from "#src/canvas/link/context-registry.js";
import { CanvasMessageType } from "#src/protocol/areas/ui/canvas.js";
import { trackGpu } from "#src/web-apis/gpu/addon/load.js";
import { GpuDevice } from "#src/web-apis/gpu/device/device.js";
import type { GpuTexture } from "#src/web-apis/gpu/device/texture.js";
import { GPUTextureUsage } from "#src/web-apis/gpu/enums.js";

import { GpuCanvasSurface } from "./surface.ts";

const FRAME_DIRECTORY = path.join(tmpdir(), "intellij-svelte-gpu");
const FORMATS = {
  bgra8unorm: {
    isRgba: false
  },
  rgba8unorm: {
    isRgba: true
  }
} as const;

function formatOf(format: GPUTextureFormat) {
  if (format === "bgra8unorm" || format === "rgba8unorm") {
    return FORMATS[format];
  }

  throw new TypeError(`A canvas takes "bgra8unorm" or "rgba8unorm", not "${format}"`);
}

interface Configured {
  configuration: GPUCanvasConfiguration;
  device: GpuDevice;
  texture: GpuTexture | null;
  /** The addon's key of this canvas, once it presented. */
  canvas: number | null;
  stop: () => void;
}

let lastFile = 0;

/** The web's `GPUCanvasContext` of one canvas element. */
export class GpuCanvasContext implements GPUCanvasContext {
  declare readonly __brand: "GPUCanvasContext";
  readonly canvas: HTMLCanvasElement;
  private readonly target: CanvasTarget;
  private readonly surface: GpuCanvasSurface;
  private readonly file: string;
  private configured: Configured | null = null;
  private isScheduled = false;
  private isPresenting = false;
  private isWaiting = false;

  constructor(target: CanvasTarget) {
    this.target = target;
    this.surface = new GpuCanvasSurface(target, () => this);
    // Node has no HTMLCanvasElement: the surface has what WebGPU code reads of one
    this.canvas = this.surface as unknown as HTMLCanvasElement;
    this.file = path.join(FRAME_DIRECTORY, `${process.pid}-${++lastFile}.bgra`);
  }

  configure(configuration: GPUCanvasConfiguration): undefined {
    const { device } = configuration;
    if (!(device instanceof GpuDevice)) {
      throw new TypeError("configure takes a device of intellij-svelte's WebGPU");
    }

    formatOf(configuration.format);
    this.unconfigure();
    // Left with the plugin and with the part of it a dev run replaces
    this.configured = {
      configuration,
      device,
      texture: null,
      canvas: null,
      stop: trackGpu(() => this.release())
    };
  }

  unconfigure(): undefined {
    this.configured?.stop();
  }

  private release() {
    const { configured } = this;
    this.configured = null;
    configured?.texture?.destroy();

    if (!configured || configured.canvas === null || configured.device.core.isDestroyed) {
      return;
    }

    configured.device.core.native.closeCanvas(configured.canvas);
  }

  getConfiguration() {
    const configuration = this.configured?.configuration;
    if (!configuration) {
      return null;
    }

    const { usage = GPUTextureUsage.RENDER_ATTACHMENT, alphaMode = "opaque", viewFormats = [] } = configuration;
    return {
      ...configuration,
      usage,
      alphaMode,
      viewFormats: Array.from(viewFormats),
      colorSpace: configuration.colorSpace ?? "srgb",
      toneMapping: {
        mode: "standard" as const
      }
    };
  }

  getCurrentTexture() {
    const { configured } = this;
    if (!configured) {
      throw new DOMException("The canvas is not configured", "InvalidStateError");
    }

    const width = Math.max(1, Math.floor(this.surface.width));
    const height = Math.max(1, Math.floor(this.surface.height));
    this.schedule();
    return this.textureOf(configured, {
      width,
      height
    });
  }

  private textureOf(configured: Configured, { width, height }: { width: number; height: number }) {
    const { texture, configuration, device } = configured;
    if (texture && texture.width === width && texture.height === height) {
      return texture;
    }

    texture?.destroy();
    configured.texture = device.createTexture({
      size: {
        width,
        height
      },
      format: configuration.format,
      viewFormats: Array.from(configuration.viewFormats ?? []),
      usage: (configuration.usage ?? GPUTextureUsage.RENDER_ATTACHMENT) | GPUTextureUsage.COPY_SRC
    });
    return configured.texture;
  }

  // As the web shows a canvas: after the turn that drew on it, once its microtasks ran
  private schedule() {
    if (this.isScheduled) {
      return;
    }

    this.isScheduled = true;
    setImmediate(() => {
      this.isScheduled = false;
      this.present().catch((error: unknown) => console.error("A WebGPU frame could not be shown:", error));
    });
  }

  private async present() {
    if (this.isPresenting) {
      this.isWaiting = true;
      return;
    }

    this.isPresenting = true;
    try {
      do {
        this.isWaiting = false;
        await this.presentOnce();
      } while (this.isWaiting);
    } finally {
      this.isPresenting = false;
    }
  }

  private async presentOnce() {
    const { configured } = this;
    const texture = configured?.texture;
    const mounted = this.target.mounted();
    if (!configured || !texture || !mounted || configured.device.core.isDestroyed) {
      return;
    }

    const { configuration, device } = configured;
    const { width, height } = texture;
    mkdirSync(FRAME_DIRECTORY, { recursive: true });
    configured.canvas = mounted.id;
    // The addon copies the texture before it answers, so the picture is the one of this moment
    const half = await device.core.native.present(
      mounted.id,
      texture.id,
      this.file,
      formatOf(configuration.format).isRgba
    );
    const isUnchanged = half !== 0 && half !== 1;
    if (isUnchanged || this.configured !== configured) {
      return;
    }

    // The host answers once it has the pixels: until then no other frame is written
    await mounted.link.sendMessage(CanvasMessageType.PRESENT_CANVAS_FRAME, {
      id: mounted.id,
      path: this.file,
      width,
      height,
      half,
      isOpaque: configuration.alphaMode !== "premultiplied"
    });
  }
}
