import { SvelteMap } from "svelte/reactivity";

/**
 * The props of a mounted component as an object the component reads reactively: `update` changes some of them and
 * the parts of the component that read them redraw, with no new mount (so a web view in it keeps its page).
 *
 * @param initial - The props the component starts with.
 * @returns The props object to pass to the component, and what changes them.
 */
export function createReactiveProps<Props extends object>(initial: Partial<Props>) {
  const values = new SvelteMap<string, unknown>(Object.entries(initial));
  const props = new Proxy<Props>(Object.create(null), {
    get: (_, key) => (typeof key === "string" ? values.get(key) : undefined),
    has: (_, key) => typeof key === "string" && values.has(key),
    ownKeys: () => [...values.keys()],
    getOwnPropertyDescriptor: (_, key) =>
      typeof key === "string" && values.has(key)
        ? {
            enumerable: true,
            configurable: true,
            value: values.get(key)
          }
        : undefined
  });
  return {
    props,
    update(changes: Partial<Props>) {
      for (const [key, value] of Object.entries(changes)) {
        values.set(key, value);
      }
    }
  };
}
