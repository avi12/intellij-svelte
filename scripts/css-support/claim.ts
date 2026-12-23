// What an area says of a feature the engine cannot be asked about by its key alone.

/** A stylesheet that uses the feature, which the engine must take without a warning. */
export interface Works {
  readonly css: string;
}

/** Why the feature cannot be had in an IDE, and a stylesheet that uses it, which the engine must warn about. */
export interface Never {
  readonly reason: string;
  readonly css?: string;
}

/** An area's claims by feature key; a key that ends in `.*` speaks for everything below it. */
export type Claims = Readonly<Record<string, Works | Never>>;

/**
 * Claims that a feature works, by a stylesheet that uses it.
 *
 * @example
 *   const claims = { "css.types.pi": works("button { width: calc(1px * pi) }") };
 */
export function works(css: string) {
  return { css };
}

/**
 * Claims that a feature cannot be had, and says why to the reader of the support table.
 *
 * @example
 *   const claims = { "css.at-rules.page": never({ reason: "an IDE prints no pages", css: "@page { margin: 0 }" }) };
 */
export function never(claim: Never) {
  return claim;
}
