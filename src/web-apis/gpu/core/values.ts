// The web's shorthands, written out the way the addon reads them.

/**
 * A `GPUExtent3D`, given as numbers or as an object.
 *
 * @example
 *   const { width } = extentOf([256, 256]);
 */
export function extentOf(size: GPUExtent3DStrict) {
  if (Symbol.iterator in size) {
    const [width = 1, height = 1, depthOrArrayLayers = 1] = size;
    return {
      width,
      height,
      depthOrArrayLayers
    };
  }

  const { width, height = 1, depthOrArrayLayers = 1 } = size;
  return {
    width,
    height,
    depthOrArrayLayers
  };
}

/**
 * A `GPUOrigin3D`, given as numbers or as an object.
 *
 * @example
 *   const { x, y, z } = originOf([0, 8]);
 */
export function originOf(origin: GPUOrigin3D = {}) {
  if (Symbol.iterator in origin) {
    const [x = 0, y = 0, z = 0] = origin;
    return {
      x,
      y,
      z
    };
  }

  const { x = 0, y = 0, z = 0 } = origin;
  return {
    x,
    y,
    z
  };
}

/**
 * A `GPUColor`, as four numbers.
 *
 * @example
 *   const [red] = colorOf({ r: 1, g: 0, b: 0, a: 1 });
 */
export function colorOf(color: GPUColorDict | Iterable<number> = [0, 0, 0, 0]) {
  if (Symbol.iterator in color) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = color;
    return [red, green, blue, alpha];
  }

  return [color.r, color.g, color.b, color.a];
}

/**
 * The bytes of a part of a buffer source; the offset and size count elements of a typed array, else bytes.
 *
 * @example
 *   const bytes = bytesOf({ data: new Float32Array([1, 2]), offset: 1 });
 */
export function bytesOf({ data, offset = 0, size }: { data: AllowSharedBufferSource; offset?: number; size?: number }) {
  const unit = ArrayBuffer.isView(data) && "BYTES_PER_ELEMENT" in data ? Number(data.BYTES_PER_ELEMENT) : 1;
  const whole = ArrayBuffer.isView(data)
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : new Uint8Array(data);
  const start = offset * unit;
  return whole.subarray(start, size === undefined ? whole.length : start + size * unit);
}
