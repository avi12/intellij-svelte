import { z } from "zod";

import { type Catalog, type CatalogEntry, type Catalogs, catalogSchema } from "#src/i18n/catalog/catalog.js";
import type { I18nConfig } from "#src/i18n/config.js";
import { plannedFileSchema } from "#src/manifest/files.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

const catalogsSchema = z.record(z.string(), catalogSchema);
const textFileSchema = z.strictObject({
  to: z.string(),
  text: z.string()
});
const readSchema = z.strictObject({
  catalogs: catalogsSchema,
  prelude: z.string()
});
const appliedSchema = z.strictObject({
  pluginXml: z.string(),
  files: z.array(plannedFileSchema)
});
const localizedSchema = z.strictObject({
  xml: z.string(),
  files: z.array(textFileSchema)
});
const namesSchema = z.array(z.string());

/**
 * Reads the project's catalogs and checks them against the default locale; a disagreement stops the build, naming the
 * locale and the message. Also writes the lines that install them in the plugin's entry module.
 *
 * @param options - The project folder and the `i18n` config.
 * @returns The catalogs, and the module prelude that calls `i18n.configure` with them.
 * @example
 *   const { catalogs, prelude } = readI18n({ root, config });
 */
export function readI18n({ root, config }: { root: string; config: I18nConfig }) {
  return runStep({
    step: toolchain().readI18n,
    input: {
      root,
      config
    },
    schema: readSchema
  });
}

/**
 * Applies the catalogs to the descriptor: `__MSG_name__` resolved, the `resource-bundle` declared, one `.properties`
 * planned per locale.
 *
 * @param options - The rendered descriptor, the catalogs and the `i18n` config.
 * @returns The descriptor and the files to write into the host project.
 * @example
 *   const applied = applyI18n({ pluginXml, catalogs, config });
 */
export function applyI18n({
  pluginXml,
  catalogs,
  config
}: {
  pluginXml: string;
  catalogs: Catalogs;
  config: I18nConfig;
}) {
  return runStep({
    step: toolchain().applyI18n,
    input: {
      pluginXml,
      catalogs,
      config
    },
    schema: appliedSchema
  });
}

/**
 * Puts the lines that install the catalogs ahead of an entry module; ES imports hoist, so they run first.
 *
 * @param options - The prelude (none for a plugin without `i18n`) and the entry module source.
 * @returns The source.
 * @example
 *   const entrySource = withPrelude({ prelude, source });
 */
export function withPrelude({ prelude, source }: { prelude: string | undefined; source: string }) {
  return toolchain().withPrelude(prelude, source);
}

/**
 * Moves the descriptor's `__MSG_name__` references into the bundle the IDE reads.
 *
 * @returns The descriptor and one `.properties` file per locale.
 * @throws {Error} When a reference names a message the default locale lacks.
 * @example
 *   const { xml, files } = localizePluginXml({ xml: pluginXml, catalogs, defaultLocale: "en", bundle });
 */
export function localizePluginXml(input: { xml: string; catalogs: Catalogs; defaultLocale: string; bundle: string }) {
  return runStep({
    step: toolchain().localizePluginXml,
    input,
    schema: localizedSchema
  });
}

/**
 * Where the catalogs disagree with the default locale's.
 *
 * @returns One line per problem.
 * @example
 *   const problems = catalogProblems({ catalogs, defaultLocale: "en" });
 */
export function catalogProblems(input: { catalogs: Catalogs; defaultLocale: string }) {
  return runStep({
    step: toolchain().catalogProblems,
    input,
    schema: namesSchema
  });
}

/**
 * The messages nothing names.
 *
 * @returns Their names.
 * @example
 *   const unused = unusedMessages({ catalog, sources });
 */
export function unusedMessages(input: { catalog: Catalog; sources: readonly string[] }) {
  return runStep({
    step: toolchain().unusedMessages,
    input,
    schema: namesSchema
  });
}

/**
 * A message as a `.properties` value, its slots in `MessageFormat` syntax.
 *
 * @example
 *   const value = bundleValue({ message: "It's $1" }); // "It''s {0}"
 */
export function bundleValue(entry: CatalogEntry) {
  return runStep({
    step: toolchain().bundleValue,
    input: entry,
    schema: z.string()
  });
}

/**
 * The text of a `.properties` file, sorted and ASCII-safe.
 *
 * @example
 *   const text = renderProperties({ a: "x" }); // "a=x\n"
 */
export function renderProperties(lines: Readonly<Record<string, string>>) {
  return runStep({
    step: toolchain().renderProperties,
    input: lines,
    schema: z.string()
  });
}
