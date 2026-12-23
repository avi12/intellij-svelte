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

const namesSchema = z.array(z.string()).readonly();

/** What the engine understands, as `cssRegistry` answers it. */
export const cssRegistrySchema = z.strictObject({
  properties: z.array(
    z.strictObject({
      name: z.string(),
      accepts: z.string(),
      effect: z.string(),
      tags: namesSchema.optional(),
      keys: namesSchema
    })
  ),
  pseudoClasses: z.array(
    z.strictObject({
      name: z.string(),
      description: z.string(),
      tags: namesSchema.optional()
    })
  ),
  pseudoElements: z.array(
    z.strictObject({
      name: z.string(),
      part: z.string(),
      tags: namesSchema,
      keys: namesSchema
    })
  )
});

/** What `declarationProblem` and `declarationWarning` answer. */
export const declarationProblemSchema = z.string().nullable();

/** What `checkStylesheet` answers. */
export const stylesheetCheckSchema = z.strictObject({
  scope: z.string().optional(),
  warnings: z.array(z.string()),
  errors: z.array(z.string()).default([])
});

/** What `stylesheetImports` answers. */
export const stylesheetImportsSchema = z.strictObject({
  imports: z.array(
    z.strictObject({
      specifier: z.string(),
      conditions: z.array(z.string())
    })
  ),
  css: z.string()
});

/** What `matchMedia` answers. */
export const mediaAnswerSchema = z.strictObject({
  isMatching: z.boolean(),
  unanswered: z.array(z.string())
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

// A function the addon must export; the check names it when a library lacks it
function addonFunction<Signature>(name: string) {
  return z.custom<Signature>(value => typeof value === "function", `${name} is not a function`);
}

/** What the addon's sniffer says of a file: its MIME type, and the extension its content should have when its name disagrees. */
export interface SniffedMedia {
  mime: string;
  expectedExtension?: string | null;
}

/** What a loaded addon must export; the check runs on every load, so a stale or foreign library fails by name. */
const addonExportsSchema = z.looseObject({
  addonVersion: addonFunction<() => string>("addonVersion"),
  cssRegistry: addonFunction<() => string>("cssRegistry"),
  declarationProblem: addonFunction<(property: string, value: string) => unknown>("declarationProblem"),
  declarationWarning:
    addonFunction<(input: { file: string; selector: string; property: string; value: string }) => unknown>(
      "declarationWarning"
    ),
  checkStylesheet:
    addonFunction<(input: { file: string; css: string; isScoped: boolean }) => unknown>("checkStylesheet"),
  // Optional so a build from before `@import` was read by the engine still loads
  stylesheetImports: addonFunction<(css: string) => unknown>("stylesheetImports").optional(),
  matchMedia: addonFunction<(query: string, isDark: boolean, environment?: string) => unknown>("matchMedia"),
  // Optional so a build from before the sniffer still loads; callers fall back to the extension
  sniffMedia: addonFunction<(head: Uint8Array) => string | null>("sniffMedia").optional(),
  sniffMediaFile:
    addonFunction<(head: Uint8Array, extension: string) => SniffedMedia | null>("sniffMediaFile").optional(),
  imageSize: addonFunction<
    (bytes: Uint8Array) => {
      width: number;
      height: number;
    } | null
  >("imageSize").optional(),
  rasterToPng: addonFunction<(bytes: Uint8Array) => Buffer | null>("rasterToPng").optional(),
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
