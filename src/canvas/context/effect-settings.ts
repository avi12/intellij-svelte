// The shadow and filter settings of a 2D context.

import { areFinite } from "#src/canvas/geometry/canvas-path.js";
import { PathDrawing } from "#src/canvas/geometry/paths.js";
import { parseColor } from "#src/canvas/paint/color.js";
import { parseFilter } from "#src/canvas/paint/filter.js";

import { CanvasOp } from "./opcodes.ts";

/** The `shadow*` and `filter` settings. */
export class EffectDrawing extends PathDrawing {
  get shadowColor() {
    return this.current.shadowColor;
  }

  set shadowColor(value) {
    if (parseColor(value) !== null) {
      this.current.shadowColor = value;
      this.sendShadow();
    }
  }

  get shadowBlur() {
    return this.current.shadowBlur;
  }

  set shadowBlur(value) {
    const isValid = value >= 0 && Number.isFinite(value);
    if (isValid) {
      this.current.shadowBlur = value;
      this.sendShadow();
    }
  }

  get shadowOffsetX() {
    return this.current.shadowOffsetX;
  }

  set shadowOffsetX(value) {
    if (areFinite(value)) {
      this.current.shadowOffsetX = value;
      this.sendShadow();
    }
  }

  get shadowOffsetY() {
    return this.current.shadowOffsetY;
  }

  set shadowOffsetY(value) {
    if (areFinite(value)) {
      this.current.shadowOffsetY = value;
      this.sendShadow();
    }
  }

  get filter() {
    return this.current.filter;
  }

  set filter(value) {
    const filters = parseFilter(value);
    if (filters) {
      this.current.filter = value;
      this.batch.push(CanvasOp.FILTER, ...filters);
    }
  }

  private sendShadow() {
    const { shadowColor, shadowBlur, shadowOffsetX, shadowOffsetY } = this.current;
    this.batch.push(CanvasOp.SHADOW, parseColor(shadowColor) ?? 0, shadowBlur, shadowOffsetX, shadowOffsetY);
  }
}
