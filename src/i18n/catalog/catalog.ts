import { z } from "zod";

const MAX_SUBSTITUTIONS = 9;

/** One `placeholders` entry of a message, as `chrome.i18n` spells it: `content` is a literal or a `$1`..`$9` slot. */
const placeholderSchema = z.strictObject({
  content: z.string(),
  example: z.string().optional()
});

/** One entry of a `messages.json`: the text, what it is for (for translators) and its named placeholders. */
const entrySchema = z.strictObject({
  message: z.string(),
  description: z.string().optional(),
  placeholders: z.record(z.string(), placeholderSchema).optional()
});

/** A `_locales/<locale>/messages.json`: message name to entry, the shape `chrome.i18n` reads. */
export const catalogSchema = z.record(
  z.string().regex(/^[\w@]+$/u, "a message name is letters, digits and underscores"),
  entrySchema
);

/** The catalog of one locale, checked. */
export type Catalog = z.infer<typeof catalogSchema>;
/** One entry of a catalog. */
export type CatalogEntry = Catalog[string];
/** The catalogs of a plugin by locale: `{ en, he }`, each a `messages.json`. */
export type Catalogs = Readonly<Record<string, Catalog>>;
/** The highest `$n` slot a substitution list can fill. */
export const SUBSTITUTION_LIMIT = MAX_SUBSTITUTIONS;

/**
 * Checks the text of a `messages.json`.
 *
 * @param options - The file's text and its path, which an error names.
 * @returns The catalog; throws naming the file and the entry that is wrong.
 */
export function parseCatalog({ text, file }: { text: string; file: string }) {
  const parsed = catalogSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    const issues = parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`);
    throw new Error(`${file}: ${issues.join("; ")}`);
  }

  return parsed.data;
}
