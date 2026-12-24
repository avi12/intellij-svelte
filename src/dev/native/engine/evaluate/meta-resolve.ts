import { z } from "zod";

// `import.meta.resolve` of a module that runs as a function. Node's own resolves from the module that calls it, which
// is this one, so the asking module goes along in the specifier, and the runtime's resolve hook reads it out again.

const PREFIX = "svelte-hot-resolve:";
const requestSchema = z.tuple([z.string(), z.string()]);

/**
 * What `import.meta.resolve(specifier)` answers in the module at `parentUrl`.
 *
 * @param options - The specifier as written, and the asking module's URL.
 * @returns The URL.
 * @throws {Error} When nothing installed answers to the specifier.
 * @example
 *   resolveFrom({ specifier: "svelte", parentUrl: version.url });
 */
export function resolveFrom({ specifier, parentUrl }: { specifier: string; parentUrl: string }) {
  return import.meta.resolve(`${PREFIX}${encodeURIComponent(JSON.stringify([parentUrl, specifier]))}`);
}

/**
 * The question of {@link resolveFrom} that a specifier is, for the resolve hook.
 *
 * @param specifier - What Node asks the hook to resolve.
 * @returns The asking module and what it asks for, or nothing for any other specifier.
 * @example
 *   const asked = resolveRequest(specifier);
 */
export function resolveRequest(specifier: string) {
  if (!specifier.startsWith(PREFIX)) {
    return undefined;
  }

  const [parentURL, wanted] = requestSchema.parse(JSON.parse(decodeURIComponent(specifier.slice(PREFIX.length))));
  return {
    parentURL,
    wanted
  };
}
