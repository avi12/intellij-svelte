// The numbers shared with the addon: `gpu-addon/src/commands.rs` and `create.rs` mirror their order, which
// `mirror.test.ts` checks.

/** The commands of a recorded stream. */
export const GpuOp = {
  COPY_BUFFER_TO_BUFFER: 0,
  COPY_BUFFER_TO_TEXTURE: 1,
  COPY_TEXTURE_TO_BUFFER: 2,
  COPY_TEXTURE_TO_TEXTURE: 3,
  CLEAR_BUFFER: 4,
  BEGIN_COMPUTE_PASS: 5,
  BEGIN_RENDER_PASS: 6,
  END_PASS: 7,
  SET_PIPELINE: 8,
  SET_BIND_GROUP: 9,
  DISPATCH: 10,
  DISPATCH_INDIRECT: 11,
  SET_VERTEX_BUFFER: 12,
  SET_INDEX_BUFFER: 13,
  DRAW: 14,
  DRAW_INDEXED: 15,
  DRAW_INDIRECT: 16,
  DRAW_INDEXED_INDIRECT: 17,
  SET_VIEWPORT: 18,
  SET_SCISSOR_RECT: 19,
  SET_BLEND_CONSTANT: 20,
  SET_STENCIL_REFERENCE: 21,
  EXECUTE_BUNDLES: 22,
  BEGIN_OCCLUSION_QUERY: 23,
  END_OCCLUSION_QUERY: 24,
  RESOLVE_QUERY_SET: 25
} as const;

/** The kinds of resource `create` makes. */
export const GpuKind = {
  BUFFER: 0,
  TEXTURE: 1,
  SAMPLER: 2,
  SHADER: 3,
  BIND_GROUP_LAYOUT: 4,
  BIND_GROUP: 5,
  PIPELINE_LAYOUT: 6,
  COMPUTE_PIPELINE: 7,
  RENDER_PIPELINE: 8,
  QUERY_SET: 9
} as const;
