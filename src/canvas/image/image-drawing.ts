// Pictures on a 2D context: `drawImage`, patterns and raw pixels.

import type { CommandBatch } from "#src/canvas/context/batch.js";
import { EffectDrawing } from "#src/canvas/context/effect-settings.js";
import { CanvasPatternRepetition } from "#src/canvas/context/enums.js";
import { CanvasOp } from "#src/canvas/context/opcodes.js";
import { CanvasPattern } from "#src/canvas/paint/pattern.js";

import { ImageBitmap, ImageData, nextImageId } from "./image.ts";

/** What `drawImage` and `createPattern` take beside an `ImageBitmap`: a `Canvas`, or a context's `canvas`. */
export interface CanvasImageCanvas {
  getContext(contextId: "2d"): ImageDrawing;
}

/** A context's `canvas`: its size, and its context again. */
export interface CanvasView extends CanvasImageCanvas {
  readonly width: number;
  readonly height: number;
}

/** What a context asks of the host about pictures. */
export interface CanvasCopier {
  /** The `width` and `height` of the element. */
  size(): {
    width: number;
    height: number;
  };
  /** The element once the host knows it. */
  elementId(): number;
  /** Keeps a copy of another canvas as the picture `image`, after the commands that wait. */
  copy(request: { source: number; image: number }): void;
}

/** The pictures of a context. */
export class ImageDrawing extends EffectDrawing {
  private readonly sentImages = new Set<number>();
  private readonly patternImages = new FinalizationRegistry<number>(image =>
    this.batch.push(CanvasOp.DROP_IMAGE, image)
  );

  protected readonly host: CanvasCopier;

  constructor(batch: CommandBatch, host: CanvasCopier) {
    super(batch);
    this.host = host;
  }

  /** The web's three forms: at a place, at a place and size, or a part of the source into a rectangle. */
  drawImage(image: ImageBitmap | CanvasImageCanvas, ...place: number[]) {
    const isFinite = place.every(value => Number.isFinite(value));
    if (!isFinite) {
      return;
    }

    const source = this.picture(image);
    const [x = 0, y = 0, width = source.width, height = source.height] = place;
    const isCropped = place.length === 8;
    const whole = [0, 0, source.width, source.height];
    this.batch.push(CanvasOp.DRAW_IMAGE, source.id, ...(isCropped ? place : [...whole, x, y, width, height]));
    // What the source draws next must not overtake this
    this.batch.flush();
  }

  /** The web's `createPattern`; a canvas is taken as it looks now. */
  createPattern(image: ImageBitmap | CanvasImageCanvas, repetition: string | null) {
    const wanted = repetition || "repeat";
    const found = CanvasPatternRepetition.find(name => name === wanted);
    if (!found) {
      throw new DOMException(`createPattern: '${repetition}' is no repetition`, "SyntaxError");
    }

    const isBitmap = image instanceof ImageBitmap;
    const { id } = this.picture(image, isBitmap ? undefined : nextImageId());
    const pattern = new CanvasPattern({
      image: id,
      repetition: found
    });
    // A copy of a canvas is one pattern's alone, and goes with it
    if (!isBitmap) {
      this.patternImages.register(pattern, id);
    }

    return pattern;
  }

  /** `createImageData(width, height)`, or `createImageData(imageData)` for another of its size. */
  createImageData(first: ImageData | number, height = 0) {
    const size =
      typeof first === "number"
        ? {
            width: Math.abs(Math.trunc(first)),
            height: Math.abs(Math.trunc(height))
          }
        : first;
    const isEmpty = size.width === 0 || size.height === 0;
    if (isEmpty) {
      throw new DOMException("createImageData: the size cannot be zero", "IndexSizeError");
    }

    return new ImageData(size.width, size.height);
  }

  /** The web's `putImageData`, with or without the rectangle of the image that is to be written. */
  putImageData(image: ImageData, x: number, y: number, ...dirty: [] | [number, number, number, number]) {
    const [dirtyX = 0, dirtyY = 0, dirtyWidth = image.width, dirtyHeight = image.height] = dirty;
    const left = Math.max(0, Math.trunc(Math.min(dirtyX, dirtyX + dirtyWidth)));
    const top = Math.max(0, Math.trunc(Math.min(dirtyY, dirtyY + dirtyHeight)));
    const width = Math.min(image.width, Math.trunc(Math.max(dirtyX, dirtyX + dirtyWidth))) - left;
    const height = Math.min(image.height, Math.trunc(Math.max(dirtyY, dirtyY + dirtyHeight))) - top;
    const isEmpty = width <= 0 || height <= 0;
    if (isEmpty) {
      return;
    }

    this.batch.push(
      CanvasOp.PUT_IMAGE_DATA,
      Math.trunc(x) + left,
      Math.trunc(y) + top,
      width,
      height,
      image.base64({
        left,
        top,
        width,
        height
      })
    );
  }

  /** Forgets which pictures the host has, for a canvas that lost them. */
  forgetImages() {
    this.sentImages.clear();
  }

  /** Lets go of a picture the host holds for this canvas. */
  dropImage(image: ImageBitmap) {
    if (this.sentImages.delete(image.id)) {
      this.batch.push(CanvasOp.DROP_IMAGE, image.id);
    }
  }

  /**
   * Gets the host a picture to draw: a bitmap's bytes once, or a copy of a canvas as it is now, under `copyAs` or
   * under one name per canvas, whose buffer the host reuses.
   */
  private picture(image: ImageBitmap | CanvasImageCanvas, copyAs?: number) {
    if (image instanceof ImageBitmap) {
      if (image.base64 === "") {
        throw new DOMException("The image was closed", "InvalidStateError");
      }

      if (!this.sentImages.has(image.id)) {
        this.sentImages.add(image.id);
        this.batch.push(CanvasOp.DEFINE_IMAGE, image.id, image.base64);
      }

      return image;
    }

    const context = image.getContext("2d");
    const source = context.host.elementId();
    const id = copyAs ?? -source - 1;
    context.batch.flush();
    this.batch.flush();
    this.host.copy({
      source,
      image: id
    });
    const { width, height } = context.canvas;
    return {
      id,
      width,
      height
    };
  }

  /** The canvas this context draws on. */
  get canvas() {
    const { host } = this;
    const view: CanvasView = {
      getContext: () => this,
      get width() {
        return host.size().width;
      },
      get height() {
        return host.size().height;
      }
    };
    return view;
  }
}
