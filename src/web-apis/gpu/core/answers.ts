// What the addon answers in JSON, checked on the way in and turned into the web's shapes.

import { z } from "zod";

const limitsSchema = z.record(z.string(), z.unknown());
const featuresSchema = z.array(z.string());

export const adapterSchema = z.object({
  info: z.object({
    vendor: z.string(),
    device: z.string(),
    description: z.string(),
    isFallbackAdapter: z.boolean()
  }),
  features: featuresSchema,
  limits: limitsSchema
});

export const deviceSchema = z.object({
  features: featuresSchema,
  limits: limitsSchema
});

/** What the addon reports about a device, by the names `native/crates/gpu-addon/src/device.rs` sends. */
export const GpuErrorKind = {
  VALIDATION: "validation",
  OUT_OF_MEMORY: "out-of-memory",
  INTERNAL: "internal",
  LOST: "lost"
} as const;

export const errorKindSchema = z.enum(GpuErrorKind);
export const errorSchema = z.tuple([errorKindSchema, z.string()]);

export const messagesSchema = z.array(
  z.object({
    type: z.enum(["error", "warning", "info"]),
    message: z.string(),
    lineNum: z.number(),
    linePos: z.number(),
    offset: z.number(),
    length: z.number()
  })
);

// The addon spells a texture dimension `1d`, the web `1D`
const DIMENSION = /(?<digit>\d)d$/u;

/**
 * The limits under the web's names.
 *
 * @example
 *   const { maxTextureDimension2D } = webLimits(parsed.limits);
 */
export function webLimits(limits: Record<string, unknown>) {
  const named = Object.entries(limits).map(([name, value]) => [name.replace(DIMENSION, "$<digit>D"), value]);
  // The addon serialises wgpu's limits, which hold every limit of the standard
  return Object.freeze(Object.fromEntries(named)) as unknown as GPUSupportedLimits;
}

/**
 * The asked-for limits under the addon's names.
 *
 * @example
 *   const limits = nativeLimits({ maxTextureDimension2D: 4096 });
 */
export function nativeLimits(limits: GPUDeviceDescriptor["requiredLimits"] = {}) {
  return Object.fromEntries(Object.entries(limits).map(([name, value]) => [name.replace(/(?<=\d)D$/u, "d"), value]));
}
