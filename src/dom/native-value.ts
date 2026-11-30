/**
 * What an attribute or an event handler carries inside the fake DOM: a plain
 * value, or the function or object Svelte hands over. The renderer turns the
 * serializable part into wire values and keeps functions on this side.
 */
export type NativeValue = string | number | boolean | bigint | object | null | undefined;
