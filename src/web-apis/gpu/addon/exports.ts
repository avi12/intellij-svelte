// What the GPU addon exports. Descriptors go in as JSON and answers come out as JSON, which `core/answers.ts` checks.

import { z } from "zod";

/** A device of the addon: its resources live under ids this side chooses. */
export interface NativeGpuDevice {
  describe: () => string;
  create: (id: number, kind: number, descriptor: string) => void;
  createBundle: (id: number, descriptor: string, stream: Uint32Array) => void;
  createView: (id: number, texture: number, descriptor: string) => void;
  bindGroupLayoutOf: (id: number, pipeline: number, index: number, isCompute: boolean) => void;
  compilationMessages: (shader: number) => string;
  release: (id: number) => void;
  destroyResource: (id: number) => void;
  resourceCount: () => number;
  writeBuffer: (buffer: number, offset: number, data: Uint8Array) => void;
  copyExternalImage: (descriptor: string, pixels: Uint8Array) => void;
  decodeImage: (bytes: Uint8Array) => Uint8Array;
  writeTexture: (descriptor: string, data: Uint8Array) => void;
  submit: (stream: Uint32Array) => void;
  map: (buffer: number, isWrite: boolean, offset: number, size: number) => Promise<void>;
  readMapped: (buffer: number, offset: number, size: number) => Uint8Array;
  writeMapped: (buffer: number, offset: number, data: Uint8Array) => void;
  unmap: (buffer: number) => void;
  workDone: () => Promise<void>;
  pushErrorScope: (filter: number) => void;
  popErrorScope: () => string;
  takeErrors: () => string;
  present: (canvas: number, texture: number, path: string, isRgba: boolean) => Promise<number | null | undefined>;
  closeCanvas: (canvas: number) => void;
  destroy: () => void;
}

/** An adapter of the addon. */
export interface NativeGpuAdapter {
  describe: () => string;
  requestDevice: (descriptor: string) => Promise<NativeGpuDevice>;
}

const exportsSchema = z.looseObject({
  requestAdapter: z.custom<(options: string) => Promise<NativeGpuAdapter | null | undefined>>(
    value => typeof value === "function"
  )
});

/** What the GPU addon exports. */
export type GpuExports = z.infer<typeof exportsSchema>;

/**
 * Checks what a loaded file exports.
 *
 * @throws {Error} When it is not the GPU addon, naming the file.
 * @example
 *   const addon = parseGpuExports({ exports, file });
 */
export function parseGpuExports({ exports, file }: { exports: unknown; file: string }) {
  const parsed = exportsSchema.safeParse(exports);
  if (!parsed.success) {
    throw new Error(`${file} is not the GPU addon: it exports no requestAdapter. Rebuild it`);
  }

  return parsed.data;
}
