import { createHash } from "node:crypto";

import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition, HostFile } from "#src/pipeline/kinds/definition.js";
import { kotlinString } from "#src/pipeline/kinds/views/settings.js";

import { javaPatternOf } from "./index-pattern.ts";

/** The key of `intellij-svelte.properties` the host reads every index's definition from. */
export const INDEXES_PROPERTY = "indexes";
const PACKAGE = hostClass("indexes");
const GENERATED_PACKAGE = `${PACKAGE}.generated`;
const GENERATED_FOLDER = `src/main/kotlin/${GENERATED_PACKAGE.replaceAll(".", "/")}`;
const BASE_CLASS = "HostFileIndex";
/** As many hex digits of the definition's hash as always fit a positive `Int`. */
const VERSION_DIGITS = 7;

const patternSchema = z.custom<RegExp>(
  value => Object.prototype.toString.call(value) === "[object RegExp]",
  "pattern is a regular expression"
);

/** What an index entrypoint says about itself: the files it reads, and what it finds in them. */
const indexOptionsSchema = z.strictObject({
  /** Globs on the file name, such as `*.md`. */
  filePatterns: z.array(z.string().min(1)).min(1, 'filePatterns names the files to index, such as "*.md"'),
  /** Every match of each pattern is one occurrence, found by the text of its `key` group. */
  entries: z.array(z.strictObject({ pattern: patternSchema })).min(1, "entries needs at least one { pattern }")
});

/** The options of an index as an entrypoint writes them. */
export type IndexOptions = z.input<typeof indexOptionsSchema>;

interface PlannedIndex {
  readonly name: string;
  readonly file: string;
  /** The index's name in the IDE, which no other plugin's can share. */
  readonly id: string;
  /** Changes with the definition, so the IDE indexes the files again for this index alone. */
  readonly version: number;
  readonly filePatterns: readonly string[];
  readonly patterns: readonly string[];
}

// Named by the entrypoint, never by its position: adding or removing an index leaves the others alone
function className(name: string) {
  return `FileIndex_${name.replaceAll("-", "_")}`;
}

function classSource({ name, id }: PlannedIndex) {
  return [
    `package ${GENERATED_PACKAGE}`,
    "",
    `import ${PACKAGE}.${BASE_CLASS}`,
    "",
    `/** Written by the build for the index ${name}: do not edit. */`,
    `class ${className(name)} : ${BASE_CLASS}(${kotlinString(id)})`,
    ""
  ].join("\n");
}

/**
 * `<name>.index.ts`: a file-based index of the IDE's own (`fileBasedIndex`). Its patterns run on the IDE's indexing
 * threads, with no Node there; the app asks it with `queryIndex`.
 */
export const indexKind = {
  kind: "index",
  pattern: /^(?<name>[\w-]+)\.index$/u,
  indexFile: "index.ts",
  exportName: "index",
  optionsSchema: indexOptionsSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { filePatterns, entries } = await readOptions();
    const patterns = entries.map(({ pattern }) => {
      try {
        return javaPatternOf(pattern);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${file}: ${String(pattern)} cannot be indexed: ${reason}`, { cause: error });
      }
    });
    const digest = createHash("sha1")
      .update(JSON.stringify([filePatterns, patterns]))
      .digest("hex");
    return {
      name,
      file,
      id: `${config.manifest.id}.${name}`,
      version: Number.parseInt(digest.slice(0, VERSION_DIGITS), 16),
      filePatterns,
      patterns
    };
  },
  pluginXml: planned => ({
    // The version is in the element, so a development run registers the index again when its definition changes
    extensions: planned.flatMap(({ name, id, version }) =>
      element({
        name: "fileBasedIndex",
        attributes: {
          implementation: `${GENERATED_PACKAGE}.${className(name)}`,
          id: `${id}.${version}`
        }
      })
    )
  }),
  // Nothing of an index runs in Node
  entryModule: () => ({}),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[INDEXES_PROPERTY] = JSON.stringify(
        planned.map(({ name, id, version, filePatterns, patterns }) => ({
          name,
          id,
          version,
          filePatterns,
          patterns
        }))
      );
    }

    return properties;
  },
  hostFiles(planned) {
    const files: Record<string, HostFile> = {};
    for (const index of planned) {
      files[`${GENERATED_FOLDER}/${className(index.name)}.kt`] = { content: classSource(index) };
    }

    return files;
  }
} satisfies EntrypointKindDefinition<typeof indexOptionsSchema, PlannedIndex>;
