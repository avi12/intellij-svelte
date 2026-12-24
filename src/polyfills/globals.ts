// The types of what `table.ts` adds that TypeScript's own library does not declare yet, so a plugin's code checks as it
// runs. Methods, so a later library that declares the same ones adds an overload instead of clashing.

interface UntilShortest {
  readonly mode?: "shortest" | "strict" | undefined;
}

/** How `Iterator.zip` ends: with the shortest iterable, the longest, or an error unless all are equally long. */
type ZipOptions<Padding> =
  | UntilShortest
  | {
      readonly mode: "longest";
      readonly padding?: Padding | undefined;
    };
type AnyIterable<Value> = Iterator<Value, unknown, undefined> | Iterable<Value, unknown, undefined>;
type ValueOf<Source> = Source extends AnyIterable<infer Value> ? Value : never;
type Filled<Options, Value> = Options extends { readonly mode: "longest" } ? Value | undefined : Value;

declare global {
  interface IteratorObject<T, TReturn, TNext> {
    /** The values in arrays of `size`; the last one holds what is left. */
    chunks(size: number): IteratorObject<T[], undefined, unknown>;
    /** Every run of `size` values in a row. */
    windows(size: number, undersized?: "only-full" | "allow-partial"): IteratorObject<T[], undefined, unknown>;
    /** Whether a value is among the ones after `skippedElements`. */
    includes(searchElement: T, skippedElements?: number): boolean;
    /** The values as one text, with `separator` (a comma) between them. */
    join(separator?: string): string;
  }

  interface IteratorConstructor {
    /** The values of each iterable, one iterable after another. */
    concat<Value>(...items: readonly Iterable<Value, unknown, undefined>[]): IteratorObject<Value, undefined, unknown>;
    /** The first values together, then the second ones, and so on. */
    zip<
      const Sources extends readonly AnyIterable<unknown>[],
      Options extends ZipOptions<Iterable<unknown>> = UntilShortest
    >(
      iterables: Sources,
      options?: Options
    ): IteratorObject<{ -readonly [Key in keyof Sources]: Filled<Options, ValueOf<Sources[Key]>> }, undefined, unknown>;
    /** The same with a name for each iterable. */
    zipKeyed<
      Sources extends Readonly<Record<PropertyKey, AnyIterable<unknown>>>,
      Options extends ZipOptions<object> = UntilShortest
    >(
      iterables: Sources,
      options?: Options
    ): IteratorObject<{ -readonly [Key in keyof Sources]: Filled<Options, ValueOf<Sources[Key]>> }, undefined, unknown>;
  }

  interface Math {
    /** The sum of numbers, rounded once at the end instead of at every step. */
    sumPrecise(numbers: Iterable<number>): number;
  }

  interface JSON {
    /** Text that `JSON.stringify` writes as it is: `JSON.rawJSON("12345678901234567890")`. */
    rawJSON(text: string): object;
    /** Whether a value came from `rawJSON`. */
    isRawJSON(value: unknown): boolean;
    /** Reads JSON, telling `reviver` how each primitive was written. */
    parse(
      text: string,
      reviver: (this: unknown, key: string, value: unknown, context: { source?: string }) => unknown
    ): unknown;
  }
}

export {};
