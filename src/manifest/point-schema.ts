import { z } from "zod";

// What the generated extension point schemas are built with: the attributes
// every extension takes, and errors that say what the point does accept.

/**
 * The operating systems an extension or a listener can be limited to: the `os` attribute, as `ExtensionDescriptor.Os`
 * of the IntelliJ Platform names them.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-extensions.html
 */
export const ExtensionOs = {
  FREEBSD: "freebsd",
  LINUX: "linux",
  MAC: "mac",
  UNIX: "unix",
  WINDOWS: "windows"
} as const;

/** One of `ExtensionOs`'s values. */
export type ExtensionOs = (typeof ExtensionOs)[keyof typeof ExtensionOs];

/**
 * What every extension accepts beside the attributes of its point. `gen:manifest` reads these calls off this file into
 * the data the Rust toolchain embeds.
 */
const COMMON_ATTRIBUTES = {
  /** A name other extensions of the point can order themselves against. */
  id: z.string().min(1).optional(),
  /** Where it goes among the others: `first`, `last`, `before <id>` or `after <id>`, several joined by a comma. */
  order: z.string().min(1).optional(),
  /** Registers the extension on one operating system only. */
  os: z.enum(ExtensionOs).optional()
};

const LISTED_AT_MOST = 20;

function quoted(names: readonly string[]) {
  return names.map(name => `"${name}"`).join(", ");
}

/**
 * The error for keys an object does not have, naming what it does have.
 *
 * @param options - What the keys are called (`attribute of <point>`), and the keys the object accepts.
 * @returns The `error` parameter of a strict zod object.
 */
export function unknownKeyError({ subject, known }: { subject: string; known: readonly string[] }) {
  return (issue: { code?: string | undefined; keys?: unknown }) => {
    const keys = z.array(z.string()).safeParse(issue.keys);
    if (issue.code !== "unrecognized_keys" || !keys.success) {
      return undefined;
    }

    // A long list is cut down to the names that share a word with what was written.
    const words = keys.data.map(key => (key.split(".").at(-1) ?? key).toLowerCase());
    const close = known.filter(name => words.some(word => name.toLowerCase().includes(word)));
    const listed = known.length <= LISTED_AT_MOST ? known : close;
    const hint = listed.length === 0 ? "the editor's autocomplete lists them" : listed.toSorted().join(", ");
    return `${quoted(keys.data)} is not ${subject}; there is: ${hint}`;
  };
}

/**
 * The schema of the extensions of one bean extension point: a list of
 * attribute objects, each strict, so a misspelt attribute is an error that
 * names the point and lists what it accepts.
 *
 * @param options - The qualified name of the point and the schema of each attribute of its bean.
 * @returns The optional array schema, as `declarative.extensions` holds it.
 */
export function pointSchema<Shape extends z.ZodRawShape>({ point, attributes }: { point: string; attributes: Shape }) {
  const common = z.strictObject(COMMON_ATTRIBUTES, {
    error: unknownKeyError({
      subject: `an attribute of ${point}`,
      known: [...new Set([...Object.keys(COMMON_ATTRIBUTES), ...Object.keys(attributes)])]
    })
  });
  // An attribute of the bean with a common name (many beans have their own `id`) replaces the common one.
  return z.array(common.extend(attributes)).optional();
}
