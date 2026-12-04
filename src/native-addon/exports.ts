import { z } from "zod";

const idSchema = z.int().nonnegative();

/** What the engine's `flush` answers; checked on the way out of the addon, as every loose boundary is. */
export const flushSchema = z.strictObject({
  styles: z.array(
    z.strictObject({
      id: idSchema,
      style: z.string().optional()
    })
  ),
  statesWanted: z.array(idSchema),
  sizesWanted: z.array(idSchema),
  problems: z.array(z.string())
});

/** The style engine of one plugin. Its state is a cache: rebuild it from your own data after a swap. */
export interface StyleEngine {
  /** Registers or replaces a stylesheet; `scope` is a component's scope class. */
  setStylesheet: (file: string, css: string, scope?: string) => void;

  /** Forgets a stylesheet. */
  removeStylesheet: (file: string) => void;

  /** Whether the IDE's theme is dark. */
  setDark: (isDark: boolean) => void;

  /** Takes the host's `environmentChanged` payload as JSON. */
  setEnvironment: (json: string) => void;

  /** Follows a batch of tree operations, a JSON array. */
  apply: (json: string) => void;

  /** Records a size the host reported. */
  resize: (id: number, width: number, height: number) => void;

  /** Records the states the host reported, a JSON array. */
  setStates: (id: number, json: string) => void;

  /** Styles what was invalidated; parse the answer with {@link flushSchema}. */
  flush: () => unknown;
}

/** A class the addon exports: constructed with `new`. */
type AddonClass<Instance> = new () => Instance;

/** What a loaded addon must export; the check runs on every load, so a stale or foreign library fails by name. */
const addonExportsSchema = z.looseObject({
  addonVersion: z.custom<() => string>(value => typeof value === "function", "addonVersion is not a function"),
  StyleEngine: z.custom<AddonClass<StyleEngine>>(value => typeof value === "function", "StyleEngine is not a class")
});

/** The exports of the runtime addon. */
export type AddonExports = z.infer<typeof addonExportsSchema>;

/**
 * Checks what a library exported against {@link addonExportsSchema}.
 *
 * @returns The exports, typed.
 * @throws {Error} When an export is missing, naming the file and the export.
 * @example
 *   const addon = parseAddonExports({ exports: module.exports, file });
 */
export function parseAddonExports({ exports, file }: { exports: unknown; file: string }) {
  const parsed = addonExportsSchema.safeParse(exports);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(issue => issue.message).join("; ");
    throw new Error(`${file} is not the runtime addon (${issues}): rebuild it with \`cargo build --release\``);
  }

  return parsed.data;
}
