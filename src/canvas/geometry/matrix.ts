// The 2D affine matrix of the web: `[a c e; b d f]`.

/** A matrix as `getTransform` gives it. */
export interface Matrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

/** What `setTransform`, `addPath` and a pattern take: the web's `DOMMatrix2DInit`. */
export interface MatrixInit extends Partial<Matrix> {
  readonly m11?: number;
  readonly m12?: number;
  readonly m21?: number;
  readonly m22?: number;
  readonly m41?: number;
  readonly m42?: number;
}

export const IDENTITY: Matrix = {
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: 0,
  f: 0
};

/** A matrix with the identity's values where `init` leaves one out. */
export function matrixOf(init: MatrixInit) {
  return {
    a: init.a ?? init.m11 ?? 1,
    b: init.b ?? init.m12 ?? 0,
    c: init.c ?? init.m21 ?? 0,
    d: init.d ?? init.m22 ?? 1,
    e: init.e ?? init.m41 ?? 0,
    f: init.f ?? init.m42 ?? 0
  };
}

/** `outer` applied after `inner`. */
export function multiply({ outer, inner }: { outer: Matrix; inner: Matrix }) {
  return {
    a: outer.a * inner.a + outer.c * inner.b,
    b: outer.b * inner.a + outer.d * inner.b,
    c: outer.a * inner.c + outer.c * inner.d,
    d: outer.b * inner.c + outer.d * inner.d,
    e: outer.a * inner.e + outer.c * inner.f + outer.e,
    f: outer.b * inner.e + outer.d * inner.f + outer.f
  };
}

/** Where the matrix puts a point. */
export function apply({ matrix, x, y }: { matrix: Matrix; x: number; y: number }) {
  return {
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f
  };
}

/** The matrix that undoes this one, or `null` for one that flattens the plane. */
export function invert({ a, b, c, d, e, f }: Matrix) {
  const determinant = a * d - b * c;
  const isFlat = determinant === 0 || !Number.isFinite(determinant);
  if (isFlat) {
    return null;
  }

  return {
    a: d / determinant,
    b: -b / determinant,
    c: -c / determinant,
    d: a / determinant,
    e: (c * f - d * e) / determinant,
    f: (b * e - a * f) / determinant
  };
}
