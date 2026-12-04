import path from "node:path";

import typescript from "typescript";

import { describe, Kind } from "./describe.ts";
import type { PublicApi, PublicExport } from "./model.ts";
import { BRIDGE_TYPES_ENTRY, INTERNAL_ENTRIES, INTERNAL_NAMES, PUBLIC_ENTRIES } from "./sections.ts";

// The two generated parts of API.md: the index of every name, and the reference by import path.

/** One section of the reference: the names of one subpath that are, or are not, for plugin authors. */
export interface Section {
  entry: string;
  isInternal: boolean;
  specifier: string;
  exports: readonly PublicExport[];
}

const WHOLE_INTERNAL: readonly string[] = INTERNAL_ENTRIES;
const NAMED_ENTRIES: readonly string[] = [...PUBLIC_ENTRIES, ...INTERNAL_ENTRIES, BRIDGE_TYPES_ENTRY];

/**
 * The import specifier of a subpath.
 *
 * @example
 * specifierOf({ packageName: "intellij-svelte", entry: "./ide" }); // "intellij-svelte/ide"
 *
 * @param query - The package's name and the key of its `exports`.
 * @returns What a plugin writes after `from`.
 */
export function specifierOf({ packageName, entry }: { packageName: string; entry: string }) {
  return path.posix.join(packageName, entry);
}

/**
 * The reference's sections, public ones first.
 *
 * @example
 * for (const { specifier, exports } of sectionsOf(api)) console.log(specifier, exports.length);
 *
 * @param api - The package's exports.
 * @returns Every section that has a name; the generated bridge classes have their own table instead.
 * @throws {Error} When package.json has a subpath `sections.ts` does not place.
 */
export function sectionsOf({ packageName, exports }: PublicApi) {
  const unplaced = exports.find(({ entry }) => !NAMED_ENTRIES.includes(entry));
  if (unplaced !== undefined) {
    throw new Error(`Add "${unplaced.entry}" to PUBLIC_ENTRIES or INTERNAL_ENTRIES in scripts/api-doc/sections.ts`);
  }

  function section({ entry, isInternal }: { entry: string; isInternal: boolean }) {
    const isWholeInternal = WHOLE_INTERNAL.includes(entry);
    return {
      entry,
      isInternal,
      specifier: specifierOf({
        packageName,
        entry
      }),
      exports: exports
        .filter(
          candidate =>
            candidate.entry === entry &&
            (isWholeInternal || (INTERNAL_NAMES[entry] ?? []).includes(candidate.name)) === isInternal
        )
        .toSorted((first, second) => first.name.localeCompare(second.name))
    };
  }

  return [
    ...PUBLIC_ENTRIES.map(entry =>
      section({
        entry,
        isInternal: false
      })
    ),
    ...[...PUBLIC_ENTRIES, ...INTERNAL_ENTRIES].map(entry =>
      section({
        entry,
        isInternal: true
      })
    )
  ].filter(({ exports: names }) => names.length > 0);
}

function headingOf({ specifier, isInternal }: Section) {
  return `${isInternal ? "Internal" : "Reference"} \`${specifier}\``;
}

function anchorOf(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^\w\s-]/gu, "")
    .replace(/\s/gu, "-");
}

function fenced({ code, language }: { code: string; language: string }) {
  return `\`\`\`${language}\n${code}\n\`\`\``;
}

function entryText({ name, description }: { name: string; description: ReturnType<typeof describe> }) {
  const { kind, summary, signature, example } = description;
  const isMarkup = kind === Kind.COMPONENT || example.startsWith("<");
  return [
    `### \`${name}\``,
    `${kind}${summary ? `. ${summary}` : ""}`,
    fenced({
      code: signature,
      language: "ts"
    }),
    ...(example
      ? [
          "Example:",
          fenced({
            code: example,
            language: isMarkup ? "svelte" : "ts"
          })
        ]
      : [])
  ].join("\n\n");
}

/** A name in the index: where it is documented and what it is. */
interface Listed {
  section: Section;
  kind: Kind;
}

function referenceAndIndex(api: PublicApi) {
  const documented = new Map<typescript.Symbol | string, Listed>();
  const index: (Listed & Pick<PublicExport, "name">)[] = [];
  const reference = sectionsOf(api).map(section => {
    const blocks = section.exports.map(entry => {
      const key = entry.componentFile ?? entry.symbol;
      const first = documented.get(key);
      if (first !== undefined) {
        index.push({
          name: entry.name,
          kind: first.kind,
          section
        });
        const heading = headingOf(first.section);
        return `### \`${entry.name}\`\n\nSame export as in [${heading}](#${anchorOf(heading)})`;
      }

      const description = describe({
        api,
        entry
      });
      documented.set(key, {
        section,
        kind: description.kind
      });
      index.push({
        name: entry.name,
        kind: description.kind,
        section
      });
      return entryText({
        name: entry.name,
        description
      });
    });
    const note = section.isInternal
      ? ["Framework plumbing: the generated entry module and the framework call it. A plugin does not."]
      : [];
    return [`## ${headingOf(section)}`, ...note, ...blocks].join("\n\n");
  });
  return {
    reference,
    index
  };
}

function bridgeTable(api: PublicApi) {
  const specifier = specifierOf({
    packageName: api.packageName,
    entry: BRIDGE_TYPES_ENTRY
  });
  const rows = api.exports
    .filter(({ entry }) => entry === BRIDGE_TYPES_ENTRY)
    .toSorted((first, second) => first.name.localeCompare(second.name))
    .map(({ name, symbol }) => {
      const isValue = (symbol.flags & typescript.SymbolFlags.Value) !== 0;
      const doc = typescript.displayPartsToString(symbol.getDocumentationComment(api.checker));
      const javaClass = /`(?<name>[\w.$]+)`/u.exec(doc)?.groups?.["name"] ?? "";
      return `| \`${name}\` | ${isValue ? "class and type" : "type"} | \`${javaClass}\` |`;
    });
  return [
    `## Reference \`${specifier}\``,
    `Generated handles of the IDE's classes, ${rows.length} of them. Import by name from \`${specifier}\`, or one class from \`${specifier}/<Java path>\` (\`${specifier}/com/intellij/openapi/project/Project\`). "class and type" has static methods and constructors on the value; "type" only types a handle. Every method returns a promise; the members are the ones of the Java class, declared in \`dist/bridge/generated/<Java path>.d.ts\``,
    fenced({
      code: [
        'import { currentProject } from "intellij-svelte/bridge";',
        `import { FileEditorManager } from "${specifier}";`,
        "",
        "const manager = await FileEditorManager.getInstance(await currentProject());",
        "const files = await manager.getOpenFiles();"
      ].join("\n"),
      language: "ts"
    }),
    ["| Name | Kind | Java class |", "| --- | --- | --- |", ...rows].join("\n")
  ].join("\n\n");
}

/**
 * Renders the generated parts of API.md.
 *
 * @example
 * const { index, reference } = renderApi(readPublicApi());
 *
 * @param api - The package's exports.
 * @returns The index table and the reference, as Markdown.
 */
export function renderApi(api: PublicApi) {
  const { reference, index } = referenceAndIndex(api);
  const rows = index
    .toSorted((first, second) => first.name.localeCompare(second.name))
    .map(({ name, kind, section }) => {
      const heading = headingOf(section);
      const label = `${section.specifier}${section.isInternal ? " (internal)" : ""}`;
      return `| \`${name}\` | ${kind} | [${label}](#${anchorOf(heading)}) |`;
    });
  const bridgeHeading = `Reference \`${specifierOf({
    packageName: api.packageName,
    entry: BRIDGE_TYPES_ENTRY
  })}\``;
  return {
    index: [
      "## Index",
      `Every export by name; find its entry with a search for \`### \\\`name\\\`\`. The IDE's generated classes are not listed here: see [${bridgeHeading}](#${anchorOf(bridgeHeading)})`,
      ["| Name | Kind | Import from |", "| --- | --- | --- |", ...rows].join("\n")
    ].join("\n\n"),
    reference: [...reference, bridgeTable(api)].join("\n\n")
  };
}
