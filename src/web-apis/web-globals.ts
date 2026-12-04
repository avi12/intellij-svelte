/** What one group of web APIs puts on the global scope and on `navigator`, by the name a browser uses. */
export interface WebGlobals {
  readonly global: Readonly<Record<string, unknown>>;
  readonly navigator: Readonly<Record<string, unknown>>;
}
