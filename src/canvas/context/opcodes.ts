import { z } from "zod";

/**
 * The drawing commands of a 2D context. A batch is one flat array: an opcode, then its arguments. The host's
 * `CanvasOp` lists the same names in the same order, so a member's number is its place here.
 */
const NAMES = [
  "RESET",
  "SAVE",
  "RESTORE",
  "TRANSFORM",
  "SET_TRANSFORM",
  "BEGIN_PATH",
  "CLOSE_PATH",
  "MOVE_TO",
  "LINE_TO",
  "QUADRATIC_TO",
  "BEZIER_TO",
  "SCRATCH_PATH",
  "CURRENT_PATH",
  "FILL",
  "STROKE",
  "CLIP",
  "FILL_RECT",
  "STROKE_RECT",
  "CLEAR_RECT",
  "FILL_COLOR",
  "STROKE_COLOR",
  "FILL_GRADIENT",
  "STROKE_GRADIENT",
  "LINE_WIDTH",
  "LINE_CAP",
  "LINE_JOIN",
  "MITER_LIMIT",
  "LINE_DASH",
  "GLOBAL_ALPHA",
  "COMPOSITE",
  "IMAGE_SMOOTHING",
  "FONT",
  "TEXT_ALIGN",
  "TEXT_BASELINE",
  "FILL_TEXT",
  "STROKE_TEXT",
  "DEFINE_IMAGE",
  "DRAW_IMAGE",
  "DROP_IMAGE",
  "PUT_IMAGE_DATA",
  "FILL_PATTERN",
  "STROKE_PATTERN",
  "SMOOTHING_QUALITY",
  "SHADOW",
  "FILTER",
  "TEXT_STYLE"
] as const;

/** One opcode per command, by name. */
export const CanvasOp = z
  .record(z.enum(NAMES), z.number())
  .parse(Object.fromEntries(NAMES.map((name, code) => [name, code])));

/** The names in the order of their numbers. */
export const CANVAS_OP_NAMES = NAMES;
